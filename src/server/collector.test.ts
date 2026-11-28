import assert from "node:assert/strict";
import test from "node:test";
import { Collector } from "./collector.js";
import { NETWORK_REGISTRY } from "./config.js";
import { MetricsDatabase } from "./database.js";

function rpcResponse(result: unknown): Response {
  return new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

test("collects a bounded block range and rejects an endpoint with the wrong chain ID", async () => {
  const originalFetch = globalThis.fetch;
  const database = new MetricsDatabase(":memory:");
  let observedNetwork = NETWORK_REGISTRY[0];
  const requestedMethods: string[] = [];

  globalThis.fetch = async (_input, init) => {
    const request = JSON.parse(String(init?.body)) as { method: string; params: unknown[] };
    requestedMethods.push(request.method);
    if (request.method === "eth_chainId") {
      return rpcResponse(observedNetwork.chainId === "1" ? "0x1" : "0x2");
    }

    const blockNumber = request.params[0] === "latest"
      ? 101
      : Number(BigInt(String(request.params[0])));
    return rpcResponse({
      number: `0x${blockNumber.toString(16)}`,
      hash: `0x${blockNumber.toString(16)}`,
      timestamp: `0x${(1_800_000_000 + blockNumber).toString(16)}`,
      transactions: ["0xtransaction"],
      gasUsed: "0x3e8",
      gasLimit: "0x7d0",
      baseFeePerGas: "0x3b9aca00",
    });
  };

  try {
    const network = NETWORK_REGISTRY[0];
    observedNetwork = network;
    const collector = new Collector([network], "test-key", database, 2, 5);
    await collector.pollAll();

    assert.equal(database.getLatestBlockNumber(network.slug), 101);
    assert.equal(database.getBlocksSince(network.slug, 1_799_999_000).length, 2);
    assert.equal(database.getNetworkStatus(network.slug)?.status, "ok");
    assert.equal(requestedMethods.filter((method) => method === "eth_getBlockByNumber").length, 3);

    database.deleteBlocksAfter(network.slug, 0);
    observedNetwork = { ...network, chainId: "2" };
    await new Collector([network], "test-key", database, 2, 5).pollAll();
    assert.equal(database.getNetworkStatus(network.slug)?.status, "error");
    assert.match(database.getNetworkStatus(network.slug)?.error ?? "", /chain id mismatch/i);
  } finally {
    globalThis.fetch = originalFetch;
    database.close();
  }
});

test("does not make RPC calls while collection is paused", async () => {
  const originalFetch = globalThis.fetch;
  const database = new MetricsDatabase(":memory:");
  let requestCount = 0;
  globalThis.fetch = async () => {
    requestCount += 1;
    return rpcResponse("0x1");
  };

  try {
    const collector = new Collector([NETWORK_REGISTRY[0]], "test-key", database, 2, 5);
    collector.setPaused(true);
    await collector.pollAll();

    assert.equal(collector.isPaused(), true);
    assert.equal(requestCount, 0);
  } finally {
    globalThis.fetch = originalFetch;
    database.close();
  }
});
