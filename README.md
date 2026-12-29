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

## Post-Quantum Security & Cryptographic Agility (NIST FIPS 203/204)

This repository ships MeshFrontLab's zero-dependency Post-Quantum security module (`src/pq-security.mjs`) and a machine-readable CycloneDX 1.6 Cryptographic Bill of Materials ([cbom.json](cbom.json)):

- **HNDL Defense (NIST FIPS 203):** Native Node.js 24+ hybrid `X25519+ML-KEM-768` + `HKDF-SHA-256` + `AES-256-GCM` envelope encryption with AAD-bound suite headers and algorithm-downgrade rejection.
- **Hybrid Agile Attestations (NIST FIPS 204 + Hash-Based Fallback):** Dual-signed `Ed25519+ML-DSA-65` and zero-dependency `Ed25519+WOTS+-SHA256` envelopes with 32-byte `SHA3-256` `pqCommitment` anchors and payload-size budget guards.
- **Quantum-Readiness & CI Verification:** Deterministic `PASS / WARN / FAIL` scoring (Cardano UTxO contention simulation cryptographic agility, hybrid Ed25519+ML-DSA-65 / WOTS+-SHA256 replay attestation, and X25519+ML-KEM-768 HNDL envelope encryption) backed by automated round-trip, 1-bit tamper, downgrade, payload-budget, and `cbom.json` validation tests.
