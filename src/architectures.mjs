/**
 * Two comparable Cardano Plutus-style UTxO state architectures:
 * 1. shared-global-utxo: All protocol actions spend and recreate one global state UTxO.
 * 2. partitioned-sharded-utxo: User actions spend per-shard state UTxOs while exclusive
 *    item claims still target a dedicated item UTxO.
 */

export function createLedgerState(architecture, options = {}) {
  const shardCount = options.shardCount ?? 4;
  const exclusiveItems = options.exclusiveItems ?? ["exclusive_nft_01"];
  const utxos = new Map();

  if (architecture === "shared-global-utxo") {
    utxos.set("state:global", { id: "state:global", version: 1, kind: "shared_state" });
  } else {
    for (let s = 0; s < shardCount; s += 1) {
      utxos.set(`state:shard_${s}`, { id: `state:shard_${s}`, version: 1, kind: "partitioned_state" });
    }
  }

  for (const item of exclusiveItems) {
    utxos.set(`item:${item}`, { id: `item:${item}`, version: 1, kind: "exclusive_item", claimed: false });
  }

  return {
    architecture,
    shardCount,
    utxos,
    resolveTargetKey(action) {
      if (action.kind === "claim_exclusive") {
        return `item:${action.itemId}`;
      }
      if (architecture === "shared-global-utxo") {
        return "state:global";
      }
      if (action.kind === "batcher_sweep") {
        return `state:shard_${action.shardIndex % shardCount}`;
      }
      return `state:shard_${action.userIndex % shardCount}`;
    },
  };
}
