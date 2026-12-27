import { createLedgerState } from "./architectures.mjs";

export function createSeededRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generate a deterministic concurrent workload mixing regular user deposits/swaps,
 * exclusive-item claims, and a competing batcher sweeping state UTxOs.
 */
export function generateWorkload(options = {}) {
  const seed = options.seed ?? 77;
  const userCount = options.userCount ?? 10;
  const rng = createSeededRng(seed);
  const actions = [];

  for (let u = 0; u < userCount; u += 1) {
    const buildTick = Math.floor(rng() * 3);
    const submitDelay = 1 + Math.floor(rng() * 3);
    const isExclusive = u < 2;
    actions.push({
      actionId: `act_user_${u}`,
      actor: `wallet_user_${u}`,
      userIndex: u,
      kind: isExclusive ? "claim_exclusive" : "protocol_deposit",
      itemId: isExclusive ? "exclusive_nft_01" : undefined,
      buildTick,
      submitTick: buildTick + submitDelay,
      shardIndex: u,
    });
  }

  // Competing batcher racing users during ticks 1..3
  actions.push({
    actionId: "act_batcher_0",
    actor: "wallet_batcher",
    userIndex: 0,
    kind: "batcher_sweep",
    buildTick: 0,
    submitTick: 1,
    shardIndex: 0,
  });

  return { seed, userCount, actions };
}

/**
 * Simulate deterministic concurrent UTxO execution, stale reads, retries, repeat signatures,
 * and automatic contention cause classification.
 */
export function simulateContention(workload, options = {}) {
  const architecture = options.architecture ?? "shared-global-utxo";
  const maxRetries = options.maxRetries ?? 3;
  const shardCount = options.shardCount ?? 4;
  const ledger = createLedgerState(architecture, { shardCount });

  // Track every action's lifecycle
  const states = workload.actions.map((action) => ({
    ...action,
    targetKey: ledger.resolveTargetKey(action),
    attempts: 0,
    retries: 0,
    signatures: 0,
    status: "pending",
    finalReason: null,
    nextBuildTick: action.buildTick,
    nextSubmitTick: action.submitTick,
    builtVersion: null,
  }));

  const conflicts = [];
  const maxTick = 30;

  for (let tick = 0; tick <= maxTick; tick += 1) {
    // 1. Build phase: read current UTxO version (can become stale before submitTick)
    for (const st of states) {
      if (st.status !== "pending") continue;
      if (st.nextBuildTick === tick) {
        const utxo = ledger.utxos.get(st.targetKey);
        st.builtVersion = utxo ? utxo.version : null;
        st.signatures += 1;
      }
    }

    // 2. Submit phase: deterministic ordering of submissions arriving on this tick
    const arriving = states.filter((st) => st.status === "pending" && st.nextSubmitTick === tick);
    for (const st of arriving) {
      st.attempts += 1;
      const utxo = ledger.utxos.get(st.targetKey);

      if (!utxo) {
        st.status = "failed";
        st.finalReason = "MISSING_UTXO";
        continue;
      }

      // Exclusive item already claimed -> expected competition, not a shared-state bottleneck
      if (utxo.kind === "exclusive_item" && utxo.claimed) {
        conflicts.push({
          tick,
          utxoKey: st.targetKey,
          actionId: st.actionId,
          actor: st.actor,
          cause: "EXPECTED_EXCLUSIVE_COMPETITION",
        });
        st.status = "failed";
        st.finalReason = "EXPECTED_EXCLUSIVE_COMPETITION";
        continue;
      }

      // Stale UTxO version -> input already spent by another tx in the race window
      if (st.builtVersion !== utxo.version) {
        const cause =
          utxo.kind === "exclusive_item"
            ? "EXPECTED_EXCLUSIVE_COMPETITION"
            : "SHARED_STATE_BOTTLENECK";
        conflicts.push({
          tick,
          utxoKey: st.targetKey,
          actionId: st.actionId,
          actor: st.actor,
          cause,
        });

        if (st.retries < maxRetries) {
          st.retries += 1;
          // Refresh state on next tick and rebuild/re-sign
          st.nextBuildTick = tick + 1;
          st.nextSubmitTick = tick + 2;
        } else {
          st.status = "unfinished";
          st.finalReason = "MAX_RETRIES_EXCEEDED";
        }
        continue;
      }

      // Valid submission: spend and advance UTxO version
      utxo.version += 1;
      if (utxo.kind === "exclusive_item") {
        utxo.claimed = true;
      }
      st.status = "confirmed";
      st.finalReason = "CONFIRMED";
    }
  }

  for (const st of states) {
    if (st.status === "pending") {
      st.status = "unfinished";
      st.finalReason = "SIMULATION_WINDOW_ENDED";
    }
  }

  const totalActions = states.length;
  const confirmed = states.filter((s) => s.status === "confirmed");
  const firstAttemptSuccess = states.filter((s) => s.status === "confirmed" && s.attempts === 1);
  const unfinished = states.filter((s) => s.status === "unfinished");
  const totalRetries = states.reduce((sum, s) => sum + s.retries, 0);
  const repeatSignatures = states.reduce((sum, s) => sum + Math.max(0, s.signatures - 1), 0);

  const contestedInputs = {};
  const blockedUsers = {};
  for (const c of conflicts) {
    contestedInputs[c.utxoKey] = (contestedInputs[c.utxoKey] || 0) + 1;
    blockedUsers[c.actor] = (blockedUsers[c.actor] || 0) + 1;
  }

  return {
    architecture,
    seed: workload.seed,
    totalActions,
    metrics: {
      firstAttemptSuccessCount: firstAttemptSuccess.length,
      firstAttemptSuccessRate: Number((firstAttemptSuccess.length / totalActions).toFixed(4)),
      finalCompletionCount: confirmed.length,
      finalCompletionRate: Number((confirmed.length / totalActions).toFixed(4)),
      contentionEvents: conflicts.length,
      sharedStateBottleneckEvents: conflicts.filter((c) => c.cause === "SHARED_STATE_BOTTLENECK").length,
      expectedExclusiveEvents: conflicts.filter((c) => c.cause === "EXPECTED_EXCLUSIVE_COMPETITION").length,
      averageRetries: Number((totalRetries / totalActions).toFixed(4)),
      repeatSignatures,
      unfinishedActions: unfinished.length,
    },
    contestedInputs,
    repeatedlyBlockedUsers: Object.entries(blockedUsers)
      .filter(([, count]) => count >= 2)
      .map(([actor, count]) => ({ actor, conflictCount: count })),
    perUserOutcomes: states.map((s) => ({
      actor: s.actor,
      actionId: s.actionId,
      kind: s.kind,
      status: s.status,
      attempts: s.attempts,
      retries: s.retries,
      signatures: s.signatures,
      finalReason: s.finalReason,
    })),
  };
}

export function compareArchitectures(workload, options = {}) {
  const shared = simulateContention(workload, { ...options, architecture: "shared-global-utxo" });
  const partitioned = simulateContention(workload, { ...options, architecture: "partitioned-sharded-utxo" });

  return {
    seed: workload.seed,
    userCount: workload.userCount,
    comparison: {
      sharedGlobalUtxo: shared.metrics,
      partitionedShardedUtxo: partitioned.metrics,
      improvement: {
        firstAttemptSuccessDelta: Number(
          (partitioned.metrics.firstAttemptSuccessRate - shared.metrics.firstAttemptSuccessRate).toFixed(4)
        ),
        contentionReduction: shared.metrics.contentionEvents - partitioned.metrics.contentionEvents,
        repeatSignaturesSaved: shared.metrics.repeatSignatures - partitioned.metrics.repeatSignatures,
      },
    },
    details: { shared, partitioned },
  };
}
