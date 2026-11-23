import { appendFile } from "node:fs/promises";

const apiKey = process.env.ALCHEMY_API_KEY;
const configuredNetworks = process.env.ALCHEMY_NETWORKS ?? process.env.ALCHEMY_NETWORK ?? "";
const networks = [...new Set(configuredNetworks.split(",").map((network) => network.trim()).filter(Boolean))];

if (!apiKey) {
  throw new Error("ALCHEMY_API_KEY is missing. Copy .env.example to .env and set it.");
}

if (networks.length === 0) {
  throw new Error("ALCHEMY_NETWORKS must contain at least one comma-separated network slug.");
}

const invalidNetworks = networks.filter((network) => !/^[a-z0-9-]+$/.test(network));
if (invalidNetworks.length > 0) {
  throw new Error(`Invalid network slug(s): ${invalidNetworks.join(", ")}. Use only lowercase letters, numbers, and hyphens.`);
}

async function rpc(endpoint, method, params) {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    throw new Error(`Alchemy returned HTTP ${response.status} for ${method}.`);
  }

  const result = await response.json();
  if (result.error) {
    throw new Error(`Alchemy RPC error for ${method}: ${result.error.message}`);
  }
  return result.result;
}

function formatGwei(hexValue) {
  const value = BigInt(hexValue);
  const whole = value / 1_000_000_000n;
  const fraction = (value % 1_000_000_000n).toString().padStart(9, "0").replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole.toString();
}

async function inspectNetwork(network) {
  const endpoint = `https://${network}.g.alchemy.com/v2/${encodeURIComponent(apiKey)}`;
  const [chainId, block] = await Promise.all([
    rpc(endpoint, "eth_chainId", []),
    rpc(endpoint, "eth_getBlockByNumber", ["latest", false]),
  ]);

  if (!block) {
    throw new Error("Alchemy returned no latest block.");
  }

  const gasUsed = BigInt(block.gasUsed);
  const gasLimit = BigInt(block.gasLimit);
  const gasUtilization = gasLimit === 0n ? "n/a" : `${(Number(gasUsed * 1000n / gasLimit) / 10).toFixed(1)}%`;
  const baseFee = block.baseFeePerGas ? `${formatGwei(block.baseFeePerGas)} gwei` : "n/a";
  const timestamp = new Date(Number(BigInt(block.timestamp)) * 1000).toISOString();

  return {
    network,
    chainId: BigInt(chainId).toString(10),
    blockNumber: BigInt(block.number).toString(10),
    timestamp,
    transactions: block.transactions.length,
    gasUtilization,
    baseFee,
  };
}

const results = new Array(networks.length);
let nextIndex = 0;
const workerCount = Math.min(4, networks.length);

await Promise.all(Array.from({ length: workerCount }, async () => {
  while (nextIndex < networks.length) {
    const index = nextIndex++;
    const network = networks[index];
    try {
      results[index] = await inspectNetwork(network);
    } catch (error) {
      results[index] = { network, error: error.message };
    }
  }
}));

const lines = [
  "| Network slug | Environment | Chain ID | Latest block | Block time (UTC) | Transactions | Gas used / limit | Base fee |",
  "| --- | --- | ---: | ---: | --- | ---: | ---: | ---: |",
];

for (const result of results) {
  if (result.error) {
    lines.push(`| ${result.network} | unknown | n/a | n/a | n/a | n/a | n/a | Error: ${result.error} |`);
    continue;
  }

  const environment = result.network.endsWith("-testnet") ? "testnet" : "mainnet";
  lines.push(`| ${result.network} | ${environment} | ${result.chainId} | ${result.blockNumber} | ${result.timestamp} | ${result.transactions} | ${result.gasUtilization} | ${result.baseFee} |`);
}

const report = lines.join("\n");
console.log(report);

if (process.argv.includes("--append")) {
  const generatedAt = new Date().toISOString();
  await appendFile(
    new URL("../findings.md", import.meta.url),
    `\n\n### ${generatedAt.slice(0, 10)} — Alchemy network snapshot\n\nGenerated at ${generatedAt} using \`eth_chainId\` and \`eth_getBlockByNumber("latest", false)\` on each configured endpoint. The environment label is inferred from the slug suffix. Transaction counts, gas utilization, and base fees describe each latest block at collection time; base fee is unavailable on some networks. The standard EVM RPC responses used here do not identify a native currency or consensus mechanism, so neither is inferred.\n\n${report}\n`,
    "utf8",
  );
  console.error("Appended network snapshot to findings.md");
}

if (results.some((result) => result.error)) {
  process.exitCode = 1;
}
