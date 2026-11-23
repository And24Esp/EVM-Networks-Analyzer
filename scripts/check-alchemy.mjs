const apiKey = process.env.ALCHEMY_API_KEY;
const configuredNetworks = process.env.ALCHEMY_NETWORKS ?? process.env.ALCHEMY_NETWORK ?? "eth-mainnet";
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

async function rpc(endpoint, method) {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: [] }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    throw new Error(`Alchemy returned HTTP ${response.status} for ${method}. Check the network slug and app access.`);
  }

  const result = await response.json();
  if (result.error) {
    throw new Error(`Alchemy RPC error for ${method}: ${result.error.message}`);
  }
  return result.result;
}

let failed = false;

for (const network of networks) {
  const endpoint = `https://${network}.g.alchemy.com/v2/${encodeURIComponent(apiKey)}`;
  try {
    const [chainId, blockNumber] = await Promise.all([
      rpc(endpoint, "eth_chainId"),
      rpc(endpoint, "eth_blockNumber"),
    ]);

    console.log(`Connected to Alchemy network "${network}"`);
    console.log(`Chain ID: ${BigInt(chainId).toString(10)}`);
    console.log(`Latest block: ${BigInt(blockNumber).toString(10)}`);
  } catch (error) {
    failed = true;
    console.error(`Failed to check "${network}": ${error.message}`);
  }
}

if (failed) {
  process.exitCode = 1;
}
