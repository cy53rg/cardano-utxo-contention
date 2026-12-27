import assert from "node:assert/strict";
import test from "node:test";
import { compareArchitectures, generateWorkload, simulateContention } from "../src/index.mjs";

test("replays identical contention scenarios deterministically from the same seed", () => {
  const w1 = generateWorkload({ seed: 77, userCount: 12 });
  const w2 = generateWorkload({ seed: 77, userCount: 12 });
  const r1 = simulateContention(w1, { architecture: "shared-global-utxo", maxRetries: 3 });
  const r2 = simulateContention(w2, { architecture: "shared-global-utxo", maxRetries: 3 });
  assert.deepEqual(r1, r2);
});

test("distinguishes expected exclusive-item competition from shared-state bottlenecks", () => {
  const workload = generateWorkload({ seed: 77, userCount: 12 });
  const shared = simulateContention(workload, { architecture: "shared-global-utxo", maxRetries: 3 });

  assert.ok(shared.metrics.expectedExclusiveEvents >= 1);
  assert.ok(shared.metrics.sharedStateBottleneckEvents >= 1);
  assert.ok(shared.contestedInputs["state:global"] >= 1);
});

test("partitioned-sharded-utxo outperforms shared-global-utxo under identical workload", () => {
  const workload = generateWorkload({ seed: 77, userCount: 12 });
  const report = compareArchitectures(workload, { maxRetries: 3, shardCount: 4 });

  assert.ok(
    report.comparison.partitionedShardedUtxo.firstAttemptSuccessRate >=
      report.comparison.sharedGlobalUtxo.firstAttemptSuccessRate
  );
  assert.ok(report.comparison.improvement.contentionReduction > 0);
  assert.ok(report.comparison.improvement.repeatSignaturesSaved >= 0);
});
