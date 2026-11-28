# Chain Pulse — MVP Architecture

## 1. Purpose

Chain Pulse is a read-only multichain observatory. The implemented first version compares observable network operation across a curated set of Alchemy-connected networks. Its focus is the chain and its blockspace—not a wallet owner's portfolio; selected-token analysis remains a follow-up phase.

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
- Network-specific support status, freshness, and error reporting.
- SQLite persistence for collected block observations and network status.

### Explicitly out of scope

- Address-centric portfolio, wallet history, identity, or personal account analytics.
- Sending transactions, signing, wallet custody, or managing user keys.
- A universal health score or conclusions about decentralization, validator honesty, consensus security, or economic sustainability.
- USD valuation until asset identity, price provider, coverage, and update semantics are specified.
- Full-chain historical indexing, complete holder counts, or exhaustive contract discovery.
- Direct measurement of decentralized-storage services such as Arweave/Filecoin, non-EVM execution, data-availability guarantees, oracle correctness, bridge security, decentralized compute workloads, DePIN services, or private state.

Those areas are important to the broader Web3 ecosystem, but are not directly measured by ordinary EVM RPC. They require separate providers, protocol-specific data, or different measurement methods. Some protocols in these categories may run on an in-scope chain; that does not make the protocol's off-chain service quality observable from chain blocks alone.

## 3. Network cohort

The cohort below balances established, high-activity networks with newer and application-focused ecosystems. The 6/3/3 comparison groups are analytical lenses rather than strict or mutually exclusive architecture labels. Confirm current network documentation and provider support before drawing conclusions.

| Alchemy slug | Comparison group | Working role | Notes for analysis |
| --- | --- | --- | --- |
| `eth-mainnet` | Layer 1 | Established L1 baseline | Reference point for Ethereum settlement and blockspace. |
| `bnb-mainnet` | Layer 1 | High-activity general-purpose L1 | Adds an established EVM network with a different validator and fee-market design. |
| `polygon-mainnet` | Layer 1 | High-activity PoS EVM network | Treat Polygon PoS as its own architecture, not as Ethereum L1. |
| `monad-mainnet` | Layer 1 | Newer high-throughput EVM L1 | Compare observed activity with design goals; stated capacity is not measured throughput. |
| `arc-mainnet` | Layer 1 | Stablecoin-payments L1 | Payment-oriented design and USDC gas make fee semantics distinct. |
| `tempo-mainnet` | Layer 1 | Payments-focused L1; Watchlist | Designed for payment activity; watchlist status is not a traffic ranking or forecast. |
| `base-mainnet` | Layer 2 | High-activity Ethereum L2 | OP Stack L2; block RPC alone does not capture L1 data and settlement costs. |
| `zksync-mainnet` | Layer 2 | ZK rollup | Do not infer proof latency or full rollup costs from block timestamps alone. |
| `robinhood-mainnet` | Layer 2 | Finance-focused Arbitrum L2; Watchlist | An Arbitrum-based L2 focused on financial infrastructure and tokenized assets. |
| `ronin-mainnet` | Consumer & gaming ecosystems | Gaming-focused EVM network | A use-case lens; it is not a separate consensus category. |
| `abstract-mainnet` | Consumer & gaming ecosystems | Consumer-focused ZK rollup | Technically an L2; grouped here by use-case focus. |
| `mythos-mainnet` | Consumer & gaming ecosystems | Gaming-focused L1; Watchlist | Gaming-oriented activity should be interpreted in its ecosystem context. |

The six Layer 1s, three Layer 2s, and three consumer & gaming ecosystems form balanced comparison groups, not exclusive technical taxonomies. Abstract is a ZK-rollup L2 but is placed in this group by use case. “Watchlist” marks Tempo, Robinhood Chain, and Mythos for closer observation; it does not imply low current traffic or guarantee future potential. Testnets may be used for development, but must be labeled as test environments and excluded from production comparisons by default. Configuration should permit networks to be added or removed without changing metric calculation code.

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
                    | per configured    |   | blocks/status      |
                    | network           |   +--------------------+
                    +-------------------+

 ERC-20 transfer logs are queried only for configured contract addresses.
 A future market-data provider is a separate, optional integration.
```

### Components

- **React + TypeScript UI:** Renders the network overview, selected-network activity chart, windowed metrics, timestamps, coverage, and errors. It does not call Alchemy directly.
- **Node.js API/backend-for-frontend:** Owns the Alchemy key, serves normalized data, schedules bounded collection, applies per-network timeouts/concurrency limits, and isolates provider-specific request details.
- **Network registry:** Configuration for slug, expected chain ID, environment, and working comparison role. These roles are provisional labels and should be verified before interpretation.
- **RPC adapter:** Small interface for read-only JSON-RPC operations and normalized error handling. It should not disguise unsupported methods or RPC errors as zero values.
- **Metric calculator:** Pure calculations over stored block observations with explicit units and observation windows.
- **Persistence:** The server uses Node's built-in `node:sqlite` module and stores block observations and network status in `data/chain-pulse.sqlite` by default.
- **Collector:** Polls the configured network cohort on a configurable cadence, checks chain IDs, backfills a bounded block range, overlaps recent blocks to detect shallow reorgs, and records per-network outcomes.

## 5. Data and collection flow

1. Load and validate the network registry, selected cohort, and server-side Alchemy configuration.
2. Query `eth_chainId` to verify endpoint identity against configured metadata.
3. Collect latest block data with `eth_getBlockByNumber`; bootstrap a bounded recent block range and subsequently fetch new blocks, with a small overlap for reorg detection.
4. Validate and normalize numeric values, timestamps, optional fields, and errors.
5. Persist block number/hash, timestamp, transaction count, gas used/limit, optional base fee, observation time, and successful network status atomically per network.
6. Calculate windowed summaries from persisted observations.
7. Serve the UI with values, metric definitions, selected window, data age, and per-network status.

Use the chain's observed block number and hash as provenance. Recent observations may be reorganized; the collector re-fetches a small recent overlap and commits each network's fetched batch atomically. Do not label them final unless finality is established using a chain-appropriate method. Finality rules are chain-specific and are not part of the generic MVP.

## 6. MVP metrics

Each metric should show its unit, aggregation window, number of observations, and latest collection time.

| Metric | Proposed calculation | Interpretation / limitation |
| --- | --- | --- |
| Block interval | Mean and median timestamp differences between adjacent observed block numbers in the window. | A timestamp-based interval is not a direct measure of finality or user-perceived latency; gaps are excluded. |
| Transactions per block | Count transactions in each observed block; summarize over the window. | Empty blocks are valid observations, not missing data. |
| Approximate throughput | Total transactions divided by elapsed timestamp span when the observed range has no missing block numbers. | Label as approximate; with block gaps, the dashboard withholds the value. Batching and rollup semantics vary. |
| Gas utilization | `sum(gasUsed) / sum(gasLimit)` across observed blocks in the window. | Gas units and block-limit policy differ; compare trends within a chain more readily than absolute values across chains. |
| Latest base fee | Record the latest `baseFeePerGas` where present. | It may be absent or have chain-specific semantics; do not substitute `eth_gasPrice` and call it base fee. |
| Data freshness | Time since the most recent successful collection and age of the latest block timestamp. | A stale endpoint can be provider lag, chain behavior, or collection failure; show evidence, not an automatic diagnosis. |

### Metric interpretation

- Do not compare raw block heights across networks.
- A low transaction count or utilization for one block is not evidence of poor chain health.
- Compare distributions and trends over consistent windows; show network-specific context.
- Avoid a single score until there is a defensible, validated methodology and a user need for it.
- Distinguish **missing**, **unsupported**, **stale**, **failed**, and genuine **zero** values.

## 7. Token model

Token monitoring is not implemented in the first version. It is a possible opt-in follow-up, not a token discovery or portfolio system.

- A token record is identified by `(network slug, contract address)`; symbol alone is not unique.
- Read metadata only when the network/method supports it; validate symbol, name, and decimals as untrusted contract responses.
- Use `eth_getLogs` over bounded block ranges for `Transfer` events from configured contracts.
- Normalize amounts using verified token decimals; retain raw integer values for auditability.
- Do not assume the native gas asset is an ERC-20 contract or has the same token identity on every chain.
- Keep market prices out of the first cut. If added, maintain an explicit asset-ID mapping, source, timestamp, and coverage/error status.

## 8. API and UI shape

Implemented server endpoints:

- `GET /api/health` — API process status and configured network count.
- `GET /api/overview?windowHours=1|6|24` — normalized metrics, chart samples, and per-network status for the configured cohort.

The API validates the requested window and returns per-network results rather than failing the entire overview when one chain errors.

UI views:

1. **Overview:** Network cards, collection freshness, coverage, and recent metrics.
2. **Selected network:** Transaction-per-block trend, block cadence, utilization, fee data, and collection status.
3. **Window controls:** 1-, 6-, and 24-hour observation windows.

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

- The server verifies each returned chain ID against the configured cohort.
- Verify `eth_chainId`, latest-block retrieval, optional base-fee fields, and bounded block-range behavior.
- Review collection results per network before interpreting them.

### Phase 1 — Chain overview

- Implemented: read-only backend, curated network registry, bounded collector, local SQLite persistence, and React dashboard.
- Implemented: block interval, transaction counts, approximate throughput, gas utilization, optional base fee, freshness, and per-network errors.
- Validate the twelve-network cohort's live response and coverage before using the dashboard for comparative conclusions.

### Phase 2 — Token activity (not implemented)

- Add a curated list of ERC-20 contracts and bounded transfer-log collection.
- Verify decimals/metadata and show contract-specific coverage.
- Treat USD pricing as a later decision, not a hidden dependency.

### MVP acceptance criteria

- The application displays configured chain IDs, detects mismatches, and surfaces per-network request errors.
- Displayed metrics include the chain, units, selected window, and sample count or observation timestamp.
- Missing, stale, failed, and genuine zero values are distinguishable.
- One network's failure does not hide successful results from others.
- Observed blocks and network status persist in SQLite across restarts.
- No transaction submission, wallet address collection, or browser-exposed Alchemy key is present.

## 11. Implemented boundary

The first version currently provides:

- A React + TypeScript dashboard and a same-origin Express API.
- A server-side Alchemy JSON-RPC collector for the curated twelve-network cohort.
- SQLite-backed block observations and per-network collection status.
- Rolling chain metrics, collection warnings, and 1-, 6-, and 24-hour windows.
- Existing connectivity and one-time snapshot utility scripts.

It does **not** yet include ERC-20 transfer monitoring, native-token metadata, USD valuations, receipt-based transaction-success rates, full historical indexing, manual network selection, or domain-specific integrations. Recent blocks are re-fetched with a shallow overlap; this is not a chain-specific finality or deep-reorg guarantee.
