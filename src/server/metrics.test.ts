import assert from "node:assert/strict";
import test from "node:test";
import { NETWORK_REGISTRY } from "./config.js";
import { buildNetworkSummary } from "./metrics.js";
import type { BlockObservation, StoredNetworkStatus } from "../shared/types.js";

const network = NETWORK_REGISTRY[0];
const now = 1_800_000_000;

function block(overrides: Partial<BlockObservation> = {}): BlockObservation {
  return {
    networkSlug: network.slug,
    blockNumber: 1,
    blockHash: "0xabc",
    timestamp: now - 120,
    transactionCount: 2,
    gasUsed: "500",
    gasLimit: "1000",
    baseFeeWei: "1000000000",
    observedAt: now,
    ...overrides,
  };
}

const healthyStatus: StoredNetworkStatus = {
  networkSlug: network.slug,
  status: "ok",
  lastAttemptAt: now,
  lastSuccessAt: now,
  latestBlockNumber: 2,
  latestBlockTimestamp: now - 60,
  error: null,
  coverageWarning: null,
};

test("builds windowed throughput, block cadence, utilization, and base-fee metrics", () => {
  const summary = buildNetworkSummary(network, healthyStatus, [
    block({ blockNumber: 1, timestamp: now - 120, transactionCount: 2 }),
    block({ blockNumber: 2, timestamp: now - 60, transactionCount: 4, gasUsed: "750", baseFeeWei: "2000000000" }),
  ], 1, now);

  assert.equal(summary.blockCount, 2);
  assert.equal(summary.averageBlockIntervalSeconds, 60);
  assert.equal(summary.medianBlockIntervalSeconds, 60);
  assert.equal(summary.averageTransactionsPerBlock, 3);
  assert.equal(summary.approximateTransactionsPerSecond, 0.1);
  assert.equal(summary.gasUtilizationPercent, 62.5);
  assert.equal(summary.latestBaseFeeGwei, 2);
  assert.equal(summary.chart.length, 2);
});

test("keeps unavailable metrics null and excludes observations outside the selected window", () => {
  const summary = buildNetworkSummary(network, null, [
    block({ timestamp: now - 60, baseFeeWei: null }),
    block({ blockNumber: 2, timestamp: now - 7_200, baseFeeWei: "1000000000" }),
  ], 1, now);

  assert.equal(summary.status, "starting");
  assert.equal(summary.blockCount, 1);
  assert.equal(summary.approximateTransactionsPerSecond, null);
  assert.equal(summary.gasUtilizationPercent, 50);
  assert.equal(summary.latestBaseFeeGwei, null);
  assert.equal(summary.baseFeeAvailable, false);
});

test("withholds throughput and flags gaps in the observed block range", () => {
  const summary = buildNetworkSummary(network, healthyStatus, [
    block({ blockNumber: 10, timestamp: now - 120 }),
    block({ blockNumber: 12, timestamp: now - 60 }),
  ], 1, now);

  assert.equal(summary.approximateTransactionsPerSecond, null);
  assert.equal(summary.averageBlockIntervalSeconds, null);
  assert.match(summary.coverageWarning ?? "", /blocks are missing/i);
});
