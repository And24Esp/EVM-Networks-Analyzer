# EVM Networks Analyzer

## Product direction

**Chain Pulse** is the proposed first product: a read-only multichain observatory for comparing chain activity, blockspace use, fees, and selected token activity. It treats chains and tokens—not individual wallets—as the primary objects of analysis.

The product hypothesis is that developers and Web3 learners need a clear way to compare how different network designs behave over time, while seeing the limits and context behind each metric. The goal is descriptive insight, not a single opaque “chain health” score.

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the business scope, proposed system design, metrics, data flow, and delivery phases.

## Proposed first-version scope

### In scope

- Compare a curated, configurable set of Alchemy networks.
- Show chain identity and data freshness, recent block cadence, transactions per block, approximate throughput, gas utilization, and base-fee trends where supported.
- Track transfer activity for explicitly configured ERC-20 contracts; optionally show native-asset context when verified metadata is available.
- Present per-chain metrics and comparisons with definitions, observation windows, and caveats.
- Use read-only RPC/API access and report per-network failures and unsupported metrics explicitly.

### Out of scope for the first version

- Wallet/address portfolio exploration, transaction signing, or transaction submission.
- A universal chain-health score, security/decentralization assessment, or claims about validator quality.
- USD token valuations until token identity, price source, coverage, and freshness are deliberately selected.
- Native decentralized-storage analysis (for example Arweave or Filecoin), non-EVM RPC analysis, or direct measurement of data availability, oracle quality, bridge security, decentralized compute, DePIN, or privacy systems.

These are adjacent parts of Web3, but they require different APIs and measurement models. A protocol may still run on one of the selected chains; that does not make its off-chain service behavior visible through ordinary EVM RPC.

## Candidate comparison networks

The proposed cohort combines architectural variety with the extra independent-L1 comparisons discussed during planning. These are working labels, not mutually exclusive or permanent classifications; verify current architecture and Alchemy method coverage before treating each label or metric as authoritative.

| Alchemy slug | Working comparison role |
| --- | --- |
| `eth-mainnet` | Ethereum L1 baseline |
| `arb-mainnet` | Optimistic-rollup example |
| `zksync-mainnet` | ZK-rollup example |
| `polygon-mainnet` | Independent PoS EVM-network comparison |
| `avax-mainnet` | Avalanche C-Chain L1 comparison |
| `arc-mainnet` | Stablecoin-focused L1 comparison |
| `ronin-mainnet` | Application-focused network example |
| `astar-mainnet` | Shared-security / parachain example to verify |
| `citrea-mainnet` | EVM rollup with a different settlement-layer focus; overlaps the ZK-rollup category |

This is a research shortlist, not a requirement to enable every network in the first deployment. Start with a smaller set, validate each required RPC method, then expand. `arc-testnet` and any other testnet should be explicitly identified as test environments rather than mixed silently into mainnet comparisons.

## Current repository status

This repository currently contains Alchemy connectivity and network-snapshot scripts. The React UI, application server, persistence layer, and Chain Pulse metrics dashboard described in the architecture are **proposed work and have not yet been implemented**.

## Configure Alchemy access

1. Copy `.env.example` to `.env`.
2. Set `ALCHEMY_API_KEY` to the key for your Alchemy app.
3. Set `ALCHEMY_NETWORKS` to a comma-separated list of exact Alchemy slugs, for example `eth-mainnet,arb-mainnet,base-mainnet`.
4. Run `npm.cmd run check:alchemy` on Windows (or `npm run check:alchemy` elsewhere) to check `eth_chainId` and `eth_blockNumber` for each configured endpoint.
5. Run `npm.cmd run report:networks -- --append` to collect the current block snapshot and append it to `findings.md`.

The snapshot script currently records chain ID, latest block, timestamp, transaction count, gas utilization, and base fee when available. It does not yet calculate rolling windows, persistent time series, ERC-20 trends, or the proposed dashboard metrics.

Keep `.env` private; it is excluded from Git. Do not paste the API key into chat or add it to tracked files. The key appears in the Alchemy endpoint URL at request time, so avoid logging or sharing raw URLs.

The existing scripts use Node.js built-in `fetch` and `--env-file` support (Node.js 20.6 or newer); no third-party packages are currently required.

## Analysis practices

- Use read-only calls for analysis.
- Distinguish RPC observations from interpretation; record the network, method, observation time, and window.
- Do not compare raw block height across chains as a measure of activity.
- Treat recent blocks and timestamps as potentially reorgable or delayed; expose data freshness and missing data.
- Do not infer native token, consensus, or finality properties from a slug or chain ID alone.
- Record confirmed findings in [findings.md](./findings.md), without secrets.
