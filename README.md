# Chain Pulse — EVM Network Analyzer

Chain Pulse is a read-only multichain observatory for comparing chain activity, blockspace use, and fee signals. It treats networks—not individual wallets—as the primary objects of analysis. Selected-token monitoring is a follow-up feature; the current dashboard favors transparent, contextual signals over a single “chain health” score.

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the architecture, metric definitions, scope, and implementation details.

## Run the application

Requirements: Node.js 22.13 or newer (the server uses Node's built-in SQLite module).

1. Copy `.env.example` to `.env`.
2. Set `ALCHEMY_API_KEY` to your app key locally; do not share or commit it.
3. Ensure every slug in `CHAIN_PULSE_NETWORKS` is also in `ALCHEMY_NETWORKS` and accessible in your Alchemy app.
4. Install dependencies with `npm.cmd install` on Windows (`npm install` elsewhere).
5. Start the React UI and API server with `npm.cmd run dev`; open the Vite URL printed in the terminal (normally `http://127.0.0.1:5173`).

The API server is bound to loopback and keeps the Alchemy key server-side. In development, Vite proxies `/api` requests to it. For a production build, run `npm.cmd run build` followed by `npm.cmd start`; the server serves the bundled UI at `http://127.0.0.1:3001` by default.

## Network cohort

By default, Chain Pulse monitors the cohort below. Set `CHAIN_PULSE_NETWORKS` to a comma-separated subset to reduce API usage or stage rollout. Network roles are working labels, can overlap, and should not be read as a definitive taxonomy.

| Alchemy slug | Working comparison role |
| --- | --- |
| `eth-mainnet` | Ethereum L1 baseline |
| `arb-mainnet` | Optimistic-rollup example |
| `zksync-mainnet` | ZK-rollup example |
| `polygon-mainnet` | Independent PoS EVM-network comparison |
| `avax-mainnet` | Avalanche C-Chain L1 comparison |
| `arc-mainnet` | Stablecoin-focused L1 comparison |
| `ronin-mainnet` | Application-focused network example |
| `astar-mainnet` | Shared-security/parachain example to verify |
| `citrea-mainnet` | Bitcoin-settlement rollup example; overlaps the ZK-rollup category |

## MVP behavior and scope

The dashboard shows network identity, collection status/freshness, latest observed block, approximate transactions per second, median block interval, average transactions per block, gas utilization, and base fee when the network reports it. Select a network card to inspect its activity chart and windowed metrics; choose a 1-, 6-, or 24-hour observation window. Observations are persisted locally in SQLite and polled from Alchemy using read-only JSON-RPC.

**Included:** configurable Alchemy network cohort, bounded recent-block collection, rolling chain-level metrics, SQLite persistence, React dashboard, explicit per-network errors/coverage warnings, and server-side API key handling.

**Not included yet:** ERC-20 monitoring, native-token metadata, USD valuations, receipt-based transaction-success rates, full historical indexing, wallet/address analytics, transaction signing/submission, a composite health score, or conclusions about consensus/security. Decentralized storage (Arweave/Filecoin), non-EVM chains, data availability, oracles, bridges, compute, DePIN, and privacy systems need separate integrations and metrics.

Metric caveats and data-flow design are documented in [ARCHITECTURE.md](./ARCHITECTURE.md). In particular, TPS is approximate, block timestamp cadence is not finality, base fee may be unavailable, and missing/failed data is not treated as zero.

## Configuration

- `ALCHEMY_API_KEY` — required; stays on the server.
- `ALCHEMY_NETWORKS` — networks available to this app; selected Chain Pulse slugs must be included.
- `CHAIN_PULSE_NETWORKS` — optional subset of the curated network cohort; defaults to all nine above.
- `POLL_INTERVAL_MS` — collection interval, default `60000` (minimum `15000`).
- `INITIAL_BLOCKS` — bootstrap recent block count, default `24`.
- `MAX_BLOCKS_PER_POLL` — maximum block range fetched per network per poll, default `200`.
- `API_PORT` — local API/server port, default `3001`.
- `DATA_DIR` — optional SQLite directory, default `data`.

Database files and `.env` are excluded from Git. The app does not log the API key or include it in browser code. Restrict the key in Alchemy's dashboard where possible.

## Existing utility scripts

- `npm.cmd run check:alchemy` checks `eth_chainId` and `eth_blockNumber` for every slug in `ALCHEMY_NETWORKS`.
- `npm.cmd run report:networks -- --append` creates a one-time latest-block snapshot in `findings.md`.
- `npm.cmd run typecheck`, `npm.cmd test`, and `npm.cmd run build` validate the app.

Use [findings.md](./findings.md) for dated research notes. Do not record secrets there.
