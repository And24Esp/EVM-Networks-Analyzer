# EVM Networks Analyzer

This project is prepared for exploratory analysis of EVM networks exposed by an Alchemy app. Questions can be investigated using Alchemy JSON-RPC, and confirmed conclusions should be recorded in [findings.md](./findings.md).

## Configure Alchemy access

1. Copy `.env.example` to `.env`.
2. Set `ALCHEMY_API_KEY` to the API key for your Alchemy app.
3. Set `ALCHEMY_NETWORKS` to a comma-separated list of Alchemy network slugs, for example `eth-mainnet,arbitrum-mainnet,base-mainnet`. The example file includes those three slugs; replace them with the exact slugs available to your app.
4. Run `npm run check:alchemy` to verify access to each listed network. The check reports the chain ID and latest block for each, and exits with an error if any network fails.
5. Run `npm run report:networks -- --append` to collect and append a Markdown snapshot of each network's latest block time, transaction count, gas utilization, and base fee (when available) to `findings.md`.

Keep `.env` private; it is excluded from Git. Do not paste the API key into chat or add it to tracked files. The API key is used in the URL path, so avoid sharing raw request URLs or verbose request logs that might contain it.

## Analysis workflow

- Choose the network(s) relevant to a question and use read-only JSON-RPC calls unless a task explicitly requires otherwise.
- Distinguish observed RPC results from interpretation, and note the network and observation time for time-sensitive findings.
- Append answers and supporting evidence to `findings.md`. Do not record the API key or other secrets there.
- Report access errors explicitly; a failed connection is not evidence that a network or feature is unavailable.

The connection check uses Node.js built-in `fetch` and `--env-file` support (Node.js 20.6 or newer); no third-party packages are required.
