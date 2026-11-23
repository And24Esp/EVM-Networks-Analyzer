# Analysis findings

Use this file as the running record of questions investigated against the Alchemy app.

## Findings

### 2026-11-23 — Alchemy connectivity check

- **Network(s):** Networks listed in the local `.env`.
- **Method / evidence:** Ran `npm run check:alchemy`, calling `eth_chainId` and `eth_blockNumber` for each configured slug.
- **Observation:** Every configured entry except `eth-mainnetbeacon` returned a chain ID and latest block. `eth-mainnetbeacon` returned HTTP 400 for `eth_blockNumber`. `eth-mainnet` itself succeeded.
- **Conclusion / caveats:** The API key and network access work for the successful entries. Check the `eth-mainnetbeacon` slug against the Alchemy dashboard; it may be a malformed or unsupported endpoint slug. The check is not fully successful until that entry is corrected or removed. Block heights are time-sensitive.


### 2026-11-23 — Alchemy network snapshot

Generated at 2026-11-23T21:58:12.668Z using `eth_chainId` and `eth_getBlockByNumber("latest", false)` on each configured endpoint. The environment label is inferred from the slug suffix. Transaction counts, gas utilization, and base fees describe each latest block at collection time; base fee is unavailable on some networks. The standard EVM RPC responses used here do not identify a native currency or consensus mechanism, so neither is inferred.

| Network slug | Environment | Chain ID | Latest block | Block time (UTC) | Transactions | Gas used / limit | Base fee |
| --- | --- | ---: | ---: | --- | ---: | ---: | ---: |
| eth-mainnet | mainnet | 1 | 26480672 | 2026-11-23T21:57:59.000Z | 131 | 24.6% | 0.133441184 gwei |
| arb-mainnet | mainnet | 42161 | 526932649 | 2026-11-23T21:58:02.000Z | 2 | 0.0% | 0.020072 gwei |
| flow-mainnet | mainnet | 747 | 86102652 | 2026-11-23T21:57:56.000Z | 0 | 0.0% | 0.000000001 gwei |
| polygon-mainnet | mainnet | 137 | 97843742 | 2026-11-23T21:58:02.000Z | 109 | 25.3% | 261.411759791 gwei |
| opt-mainnet | mainnet | 10 | 159936152 | 2026-11-23T21:58:01.000Z | 67 | 52.4% | 0.000013761 gwei |
| astar-mainnet | mainnet | 592 | 15618873 | 2026-11-23T21:58:00.000Z | 0 | 0.0% | 779.371350051 gwei |
| boba-mainnet | mainnet | 288 | 42233121 | 2026-11-23T21:58:03.000Z | 1 | 0.1% | 0.000000252 gwei |
| adi-mainnet | mainnet | 36900 | 2055630 | 2026-11-23T21:57:59.000Z | 1 | 0.4% | 95 gwei |
| stable-mainnet | mainnet | 988 | 47994439 | 2026-11-23T21:58:02.000Z | 1 | 0.0% | 1 gwei |
| edge-mainnet | mainnet | 3343 | 871315 | 2026-11-23T21:58:00.000Z | 2 | 0.0% | 0.02 gwei |
| base-mainnet | mainnet | 8453 | 61403541 | 2026-11-23T21:58:03.000Z | 31 | 14.2% | 0.005 gwei |
| citrea-mainnet | mainnet | 4114 | 15684256 | 2026-11-23T21:58:02.000Z | 0 | 0.0% | 0.001 gwei |
| tron-mainnet | mainnet | 728126428 | 88265636 | 2026-11-23T21:58:03.000Z | 454 | 0.0% | 0 gwei |
| arc-testnet | testnet | 5042002 | 73765286 | 2026-11-23T21:58:03.000Z | 8 | 2.1% | 20 gwei |
| tempo-mainnet | mainnet | 4217 | 50492530 | 2026-11-23T21:58:03.000Z | 0 | 0.0% | 0.6 gwei |
| mythos-mainnet | mainnet | 42018 | 32083583 | 2026-11-23T21:58:04.000Z | 1 | 0.0% | 0.00000025 gwei |
| zksync-mainnet | mainnet | 324 | 73080690 | 2026-11-23T21:58:02.000Z | 1 | 0.0% | 0.04525 gwei |
| zora-mainnet | mainnet | 7777777 | 54388622 | 2026-11-23T21:58:03.000Z | 1 | 0.1% | 0.000000252 gwei |
| frax-mainnet | mainnet | 252 | 44330187 | 2026-11-23T21:58:05.000Z | 1 | 0.2% | 0.000000254 gwei |
| bnb-mainnet | mainnet | 56 | 135346904 | 2026-11-23T21:58:04.000Z | 53 | 13.2% | 0 gwei |
| avax-mainnet | mainnet | 43114 | 101201985 | 2026-11-23T21:58:04.000Z | 1 | 0.0% | 7.5 gwei |
| worldchain-mainnet | mainnet | 480 | 38067723 | 2026-11-23T21:58:05.000Z | 6 | 0.2% | 0.0005 gwei |
| zetachain-mainnet | mainnet | 7000 | 20391453 | 2026-11-23T21:57:51.000Z | 0 | 0.0% | 10 gwei |
| scroll-mainnet | mainnet | 534352 | 35834225 | 2026-11-23T21:57:27.000Z | 3 | 0.5% | 0.000120008 gwei |
| linea-mainnet | mainnet | 59144 | 32693578 | 2026-11-23T21:57:47.000Z | 1 | 0.0% | 0.000000007 gwei |
| gnosis-mainnet | mainnet | 100 | 49434424 | 2026-11-23T21:58:05.000Z | 29 | 24.1% | 0.00000001 gwei |
| mantle-mainnet | mainnet | 5000 | 103670387 | 2026-11-23T21:58:06.000Z | 1 | 0.0% | 50 gwei |
| celo-mainnet | mainnet | 42220 | 83570328 | 2026-11-23T21:58:06.000Z | 5 | 1.6% | 200 gwei |
| berachain-mainnet | mainnet | 80094 | 29228184 | 2026-11-23T21:58:04.000Z | 2 | 0.2% | 1 gwei |
| metis-mainnet | mainnet | 1088 | 23456109 | 2026-11-23T21:57:54.000Z | 1 | 0.0% | n/a |
| opbnb-mainnet | mainnet | 204 | 209416623 | 2026-11-23T21:58:06.000Z | 2 | 0.0% | 0 gwei |
| shape-mainnet | mainnet | 360 | 36863308 | 2026-11-23T21:58:07.000Z | 1 | 0.1% | 0.01 gwei |
| bob-mainnet | mainnet | 60808 | 41304550 | 2026-11-23T21:58:07.000Z | 1 | 0.1% | 0.000000252 gwei |
| crossfi-mainnet | mainnet | 4158 | 10748935 | 2026-09-15T22:00:11.000Z | 0 | 0.0% | 500 gwei |
| mode-mainnet | mainnet | 34443 | 47651752 | 2026-11-23T21:58:07.000Z | 1 | 0.1% | 0.000000252 gwei |
| sei-mainnet | mainnet | 1329 | 244998000 | 2026-11-23T21:58:06.000Z | 1 | 0.1% | 50 gwei |
| anime-mainnet | mainnet | 69000 | 804602 | 2026-11-23T21:31:17.000Z | 2 | 0.0% | 500 gwei |
| apechain-mainnet | mainnet | 33139 | 55691830 | 2026-11-23T21:58:07.000Z | 2 | 0.0% | 101.68276 gwei |
| lens-mainnet | mainnet | 232 | 6525053 | 2026-11-23T21:57:31.000Z | 1 | 0.0% | 2.771222703 gwei |
| soneium-mainnet | mainnet | 1868 | 31168168 | 2026-11-23T21:58:07.000Z | 1 | 0.1% | 0.012 gwei |
| rootstock-mainnet | mainnet | 30 | 9437569 | 2026-11-23T21:56:37.000Z | 2 | 0.8% | n/a |
| unichain-mainnet | mainnet | 130 | 64722729 | 2026-11-23T21:58:08.000Z | 1 | 0.0% | 0.0005 gwei |
| sonic-mainnet | mainnet | 146 | 83036091 | 2026-11-23T21:58:06.000Z | 1 | 0.0% | 50 gwei |
| abstract-mainnet | mainnet | 2741 | 89689141 | 2026-11-23T21:58:06.000Z | 1 | 0.0% | 0.04525 gwei |
| monad-mainnet | mainnet | 143 | 124831525 | 2026-11-23T21:58:08.000Z | 47 | 23.1% | 100 gwei |
| superseed-mainnet | mainnet | 5330 | 34624013 | 2026-11-23T09:55:09.000Z | 1 | 0.1% | 0.000000252 gwei |
| settlus-mainnet | mainnet | 5371 | 55299514 | 2026-11-23T21:58:09.000Z | 1 | 0.1% | 0.00000025 gwei |
| ink-mainnet | mainnet | 57073 | 61972678 | 2026-11-23T21:58:09.000Z | 16 | 11.0% | 0.000000617 gwei |
| ronin-mainnet | mainnet | 2020 | 64001151 | 2026-11-23T21:58:09.000Z | 1 | 0.0% | 20 gwei |
| humanity-mainnet | mainnet | 6985385 | 37566057 | 2026-11-23T21:58:09.000Z | 2 | 0.0% | 0.15 gwei |
| gensyn-mainnet | mainnet | 685689 | 18377465 | 2026-11-23T21:58:09.000Z | 1 | 0.1% | 0.00000025 gwei |
| story-mainnet | mainnet | 1514 | 24924930 | 2026-11-23T21:58:03.000Z | 0 | 0.0% | 0.000000023 gwei |
| megaeth-mainnet | mainnet | 4326 | 32674079 | 2026-11-23T21:58:10.000Z | 23 | 0.0% | 0.001 gwei |
| galactica-mainnet | mainnet | 613419 | 236571 | 2026-11-23T21:55:01.000Z | 2 | 0.0% | 0.1 gwei |
| worldmobilechain-mainnet | mainnet | 869 | 38218389 | 2026-11-23T21:50:13.000Z | 2 | 0.0% | 195 gwei |
| hyperliquid-mainnet | mainnet | 999 | 52067643 | 2026-11-23T21:58:10.000Z | 0 | 0.0% | 0.1 gwei |
| plasma-mainnet | mainnet | 9745 | 38526040 | 2026-11-23T21:58:11.000Z | 12 | 86.0% | 0.000000969 gwei |
| robinhood-mainnet | mainnet | 4663 | 121741219 | 2026-11-23T21:58:11.000Z | 3 | 0.0% | 0.02038 gwei |
| elysium-mainnet | mainnet | 99901 | 10062638 | 2026-11-23T21:58:10.000Z | 2 | 0.0% | 0.5 gwei |
| rise-mainnet | mainnet | 4153 | 27865333 | 2026-11-23T21:58:12.000Z | 144 | 6.7% | 0.0004153 gwei |
| pharos-mainnet | mainnet | 1672 | 23870279 | 2026-11-23T21:58:10.000Z | 1 | 0.0% | 10 gwei |
| cronos-mainnet | mainnet | 25 | 107658929 | 2026-11-23T21:58:11.000Z | 0 | 0.0% | 375 gwei |
| arc-mainnet | mainnet | 5042 | 32801430 | 2026-11-23T21:58:11.000Z | 6 | 3.5% | 20 gwei |
| jovay-mainnet | mainnet | 5734951 | 14613650 | 2026-11-23T21:58:10.000Z | 0 | 0.0% | 0.001 gwei |
| katana-mainnet | mainnet | 747474 | 48728281 | 2026-11-23T21:58:12.000Z | 1 | 0.0% | 0.05 gwei |
| xlayer-mainnet | mainnet | 196 | 76702056 | 2026-11-23T21:58:12.000Z | 14 | 0.6% | 0.02 gwei |
| injective-mainnet | mainnet | 1776 | 193043373 | 2026-11-23T21:58:11.000Z | 0 | 4.2% | 0.16 gwei |
| kaia-mainnet | mainnet | 8217 | 233266700 | 2026-11-23T21:58:12.000Z | 0 | 0.0% | 25 gwei |
