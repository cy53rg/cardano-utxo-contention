# cardano-utxo-contention

Deterministic Cardano UTxO contention and concurrency testing framework built by **MeshFrontLab** for the Cardano DevX Bounty Program (`alwaystrueio/devx-bounties#24`).

## Capabilities

1. **Deterministic Concurrent Workloads**: Runs mixed actions across independently funded user wallets and a competing batcher with repeatable seeded timing (`seed`, `userCount`, `maxRetries`).
2. **Contention Classification**: Identifies contested UTxO inputs, affected actions, and repeatedly blocked users, separating `EXPECTED_EXCLUSIVE_COMPETITION` (multiple users claiming the same exclusive item) from `SHARED_STATE_BOTTLENECK` (unrelated actions blocked by a shared state UTxO).
3. **Configurable Recovery & Signature Tracking**: Rebuilds transactions against refreshed UTxO state on stale-input conflict, recording `repeatSignatures`, `avgRetries`, `firstAttemptSuccessRate`, `finalCompletionRate`, `unfinishedActions`, and per-user outcomes.
4. **Architecture Comparison (`shared-global-utxo` vs. `partitioned-sharded-utxo`)**: Compares identical workloads across two UTxO state architectures and exports machine-readable JSON CI reports.

## Quick Start

```bash
npm test
npm run demo
```

## License

MIT
