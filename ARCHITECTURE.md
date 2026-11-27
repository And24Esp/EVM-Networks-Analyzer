# Chain Pulse — MVP Architecture

## 1. Purpose

Chain Pulse is a proposed read-only multichain observatory. It compares observable network operation and selected token activity across a curated set of Alchemy-connected networks. Its focus is the chain and its blockspace—not a wallet owner's portfolio.

### Product hypothesis

Developers and Web3 learners need a transparent way to compare how networks behave under real use. A dashboard that explains block cadence, utilization, fees, and token activity—with clear definitions and limits—can provide more useful context than isolated chain IDs, latest blocks, or an unexplained composite score.

### Primary users

- Developers comparing network behavior before building or testing.
- Web3 learners exploring differences among L1s, rollups, and application-focused networks.
- Analysts who want a compact, time-bounded view of public chain activity.

### Product principles

1. **Describe; do not overclaim.** “Health” is a collection of observable signals, not one score.
2. **Make comparisons contextual.** Network designs have different block intervals, gas accounting, fee markets, and finality models.
3. **Show provenance.** Every value should be attributable to a chain, method, time, and aggregation window.
4. **Fail visibly per chain.** A failed request or unsupported method must not appear as a healthy zero.
5. **Read only.** No wallet connections, signing, or transaction submission in the MVP.

## 2. Scope

### In scope

- A React dashboard for a curated list of configured networks.
- An application server that calls Alchemy and keeps the API key out of the browser bundle.
- Standard JSON-RPC network identification, latest-block retrieval, and transaction/block data.
- Rolling chain-level metrics where sufficient recent data is available.
- Optional monitoring for explicitly configured ERC-20 contracts using logs and metadata.
- Network-specific support status, freshness, and error reporting.
- A small persistent store for collected observations and reproducible time-series views.

### Explicitly out of scope

- Address-centric portfolio, wallet history, identity, or personal account analytics.
- Sending transactions, signing, wallet custody, or managing user keys.
- A universal health score or conclusions about decentralization, validator honesty, consensus security, or economic sustainability.
- USD valuation until asset identity, price provider, coverage, and update semantics are specified.
- Full-chain historical indexing, complete holder counts, or exhaustive contract discovery.
- Direct measurement of decentralized-storage services such as Arweave/Filecoin, non-EVM execution, data-availability guarantees, oracle correctness, bridge security, decentralized compute workloads, DePIN services, or private state.

Those areas are important to the broader Web3 ecosystem, but are not directly measured by ordinary EVM RPC. They require separate providers, protocol-specific data, or different measurement methods. Some protocols in these categories may run on an in-scope chain; that does not make the protocol's off-chain service quality observable from chain blocks alone.

## 3. Network cohort

The cohort below is a provisional research set based on the planning discussion. Architecture labels are working hypotheses, may overlap, and should be confirmed against current project documentation. Start with a smaller set and verify Alchemy's support for each method before expanding.

| Alchemy slug | Working role | Notes for analysis |
| --- | --- | --- |
| `eth-mainnet` | Ethereum L1 baseline | Reference for Ethereum settlement and L1 blockspace. |
| `arb-mainnet` | Optimistic-rollup example | Compare execution activity with its L1 context; RPC metrics alone do not describe the complete rollup or settlement pipeline. |
| `zksync-mainnet` | ZK-rollup example | A different proof/settlement approach; do not infer proof latency from block timestamps alone. |
| `polygon-mainnet` | Independent PoS EVM-network example | Verify the exact current Polygon network and its token/consensus metadata. |
| `avax-mainnet` | Avalanche C-Chain L1 comparison | Adds another independent L1 design alongside Ethereum. |
| `arc-mainnet` | Stablecoin-focused L1 comparison | Distinct fee-asset and finance-oriented design; validate metric semantics and support. |
| `ronin-mainnet` | Application-focused network example | The app focus is not itself a consensus or scaling category. |
| `astar-mainnet` | Shared-security/parachain example to verify | Confirm current network architecture before using this label. |
| `citrea-mainnet` | EVM rollup with a different settlement-layer focus | Also overlaps the ZK-rollup category; include to compare settlement architecture, not as a separate exclusive rollup family. |

`arc-testnet` and other testnets may be used for development, but must be labeled as test environments and excluded from production comparisons by default. Configuration should permit networks to be added or removed without changing metric calculation code.

## 4. Proposed system context

```text
                         +-----------------------------+
                         | React + TypeScript dashboard|
                         | overview / chain / token    |
                         +--------------+--------------+
                                        | same-origin API
                                        v
                         +-----------------------------+
                         | Node.js application server  |
                         | auth/config, API, scheduler |
                         +------+----------------------+
                                |                    |
                         read-only RPC          normalized records
                                |                    |
                                v                    v
                    +-------------------+   +--------------------+
                    | Alchemy endpoints |   | Local SQL database |
                    | per configured    |   | snapshots/metadata |
                    | network           |   +--------------------+
                    +-------------------+

 ERC-20 transfer logs are queried only for configured contract addresses.
 A future market-data provider is a separate, optional integration.
```

### Components

- **React + TypeScript UI:** Renders overview, per-network detail, selected-token detail, comparisons, timestamps, coverage, and errors. It does not call Alchemy directly.
- **Node.js API/backend-for-frontend:** Owns the Alchemy key, serves normalized data, schedules bounded collection, applies per-network timeouts/concurrency limits, and isolates provider-specific request details.
- **Network registry:** Configuration for slug, expected chain ID, environment, verified descriptive metadata, and per-method capability status. Descriptive fields must be sourced and reviewed; never infer them from the slug.
- **RPC adapter:** Small interface for read-only JSON-RPC operations and normalized error handling. It should not disguise unsupported methods or RPC errors as zero values.
- **Metric calculator:** Pure calculations over stored blocks, receipts, and logs with explicit units and observation windows.
- **Persistence:** SQLite is a suitable local MVP option for network metadata, collection runs, block observations, and token observations. Keep the repository interface narrow so storage can change if deployment needs it.
- **Collector:** Fetches only required block ranges; bounds concurrency and request volume; records collection time and per-chain outcomes. Initial collection can be periodic, with the interval configurable.

## 5. Data and collection flow

1. Load and validate the network registry and server-side Alchemy configuration.
2. Query `eth_chainId` to verify endpoint identity against configured metadata.
3. Collect latest block data with `eth_getBlockByNumber`; use a bounded range of recent blocks for rolling metrics rather than relying on one latest block.
4. Where an explicitly supported metric requires it, collect transaction receipts or ERC-20 logs in bounded batches.
5. Validate and normalize numeric values, timestamps, optional fields, and errors.
6. Persist raw observations needed for reproducibility plus calculated summaries and collection timestamps.
7. Serve the UI with values, metric definitions, window boundaries, data age, and per-metric/per-network status.

Use the chain's observed block number and hash as provenance. Recent observations may be reorganized; do not label them final unless finality is established using a chain-appropriate method. Finality rules are chain-specific and are not part of the generic MVP.

## 6. MVP metrics

Each metric should show its unit, aggregation window, number of observations, and latest collection time.

| Metric | Proposed calculation | Interpretation / limitation |
| --- | --- | --- |
| Block interval | Difference between adjacent block timestamps; report median and range/percentiles over a window. | A timestamp-based interval is not a direct measure of finality or user-perceived latency. |
| Transactions per block | Count transactions in each observed block; summarize over the window. | Empty blocks are valid observations, not missing data. |
| Approximate throughput | Total transactions divided by elapsed timestamp span across a multi-block window. | Label as approximate; block timestamps, batching, and rollup semantics vary. |
| Gas utilization | `gasUsed / gasLimit` per block; summarize over a window. | Gas units and block-limit policy differ; compare trends within a chain more readily than absolute values across chains. |
| Base-fee trend | Record `baseFeePerGas` where present and supported. | It may be absent or have chain-specific semantics; do not substitute `eth_gasPrice` and call it base fee. |
| Transaction success rate (later MVP increment) | Successful receipts divided by receipts sampled/collected for the stated block range. | Must disclose sampling and receipt coverage; collecting every receipt may be expensive. |
| Configured ERC-20 activity (later MVP increment) | Count `Transfer` logs and optionally sum transferred units after verified decimals are applied. | Only covers configured contracts and queried ranges; transfers are not equal to economic volume or unique users. |
| Data freshness | Time since the observation was collected and age of the latest block timestamp. | A stale endpoint can be provider lag, chain behavior, or collection failure; show evidence, not an automatic diagnosis. |

### Metric interpretation

- Do not compare raw block heights across networks.
- A low transaction count or utilization for one block is not evidence of poor chain health.
- Compare distributions and trends over consistent windows; show network-specific context.
- Avoid a single score until there is a defensible, validated methodology and a user need for it.
- Distinguish **missing**, **unsupported**, **stale**, **failed**, and genuine **zero** values.

## 7. Token model

The token feature is an opt-in monitor, not a token discovery or portfolio system.

- A token record is identified by `(network slug, contract address)`; symbol alone is not unique.
- Read metadata only when the network/method supports it; validate symbol, name, and decimals as untrusted contract responses.
- Use `eth_getLogs` over bounded block ranges for `Transfer` events from configured contracts.
- Normalize amounts using verified token decimals; retain raw integer values for auditability.
- Do not assume the native gas asset is an ERC-20 contract or has the same token identity on every chain.
- Keep market prices out of the first cut. If added, maintain an explicit asset-ID mapping, source, timestamp, and coverage/error status.

## 8. API and UI shape

Illustrative server endpoints:

- `GET /api/networks` — configured networks, expected identity, capabilities, and status.
- `GET /api/networks/:slug/summary?window=...` — latest observation and rolling chain metrics.
- `GET /api/compare?networks=...&window=...` — normalized summaries for selected networks.
- `GET /api/networks/:slug/tokens/:address/activity?fromBlock=...&toBlock=...` — configured ERC-20 observations.

The API should validate slugs, block-window bounds, and addresses; cap request sizes; and return per-network results rather than failing the entire comparison when one chain errors.

UI views:

1. **Overview:** Network cards, collection freshness, coverage, and small trend summaries.
2. **Compare:** Select networks and a shared time window; present metric definitions alongside charts/tables.
3. **Network detail:** Block cadence, transactions, gas usage, fees, and collection/data quality.
4. **Token detail:** Only selected contracts, per-chain transfer activity, and metadata provenance.

## 9. Reliability, security, and privacy

- Keep `ALCHEMY_API_KEY` on the server. Never include it in frontend bundles, findings, screenshots, or application logs.
- Restrict the key in Alchemy's dashboard where possible, and set request/concurrency budgets.
- Use read-only methods only; no signing keys or wallet secrets are needed.
- Validate all user-controlled inputs; reject unknown slugs rather than constructing arbitrary endpoints.
- Use request timeouts, bounded retries for transient errors, and per-network failure states.
- Do not silently retry indefinitely or report failed/unsupported data as successful empty data.
- Avoid persisting wallet/address data; the first version does not need user addresses.
- If exposed publicly, add authentication or rate limiting and protect the API from abusive collection requests.

## 10. Delivery phases and acceptance checks

### Phase 0 — Validate data coverage

- Choose a small pilot cohort (recommended: Ethereum, Arbitrum, Polygon, Avalanche, and Arc; add a ZK-rollup comparison after checking method support).
- Verify `eth_chainId`, latest-block retrieval, optional base-fee fields, and bounded block-range behavior.
- Document which metrics are supported per network and test expected network identity.

### Phase 1 — Chain overview

- Build the read-only backend, network registry, bounded collector, local persistence, and React overview.
- Show block interval, transaction counts, gas utilization, optional base-fee trend, freshness, and errors with definitions.
- Compare at least three pilot networks over a fixed window without calculating a composite score.

### Phase 2 — Token activity

- Add a curated list of ERC-20 contracts and bounded transfer-log collection.
- Verify decimals/metadata and show contract-specific coverage.
- Treat USD pricing as a later decision, not a hidden dependency.

### MVP acceptance criteria

- The application displays correct chain IDs and distinguishes network mismatch from request failure.
- Every displayed metric includes network, units, window, observation time, and coverage/status.
- Missing, unsupported, stale, and zero values are distinguishable.
- One network's failure does not hide successful results from others.
- Results are reproducible from persisted observations and documented calculations.
- No transaction submission, wallet address collection, or browser-exposed Alchemy key is present.

## 11. Current implementation boundary

The repository currently provides:

- `.env`-based Alchemy configuration.
- `npm run check:alchemy` for `eth_chainId` and `eth_blockNumber`.
- `npm run report:networks -- --append` for a one-time latest-block snapshot appended to `findings.md`.

It does **not** yet contain the React application, backend service, scheduler, database, rolling metric calculations, token monitor, or the proposed API. Those should be implemented as separate follow-up work after the coverage-validation phase.
