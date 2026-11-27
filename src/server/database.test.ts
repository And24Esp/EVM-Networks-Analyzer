import assert from "node:assert/strict";
import test from "node:test";
import { MetricsDatabase } from "./database.js";
import type { BlockObservation, StoredNetworkStatus } from "../shared/types.js";

test("persists collections atomically and rolls back failed batches", () => {
  const database = new MetricsDatabase(":memory:");
  try {
    const block: BlockObservation = {
      networkSlug: "eth-mainnet",
      blockNumber: 123,
      blockHash: "0xabc",
      timestamp: 1_800_000_000,
      transactionCount: 7,
      gasUsed: "21000",
      gasLimit: "30000000",
      baseFeeWei: "1000000000",
      observedAt: 1_800_000_010,
    };
    const status: StoredNetworkStatus = {
      networkSlug: "eth-mainnet",
      status: "ok",
      lastAttemptAt: 1_800_000_010,
      lastSuccessAt: 1_800_000_010,
      latestBlockNumber: 123,
      latestBlockTimestamp: 1_800_000_000,
      error: null,
      coverageWarning: null,
    };

    database.saveCollection([block], status);

    assert.deepEqual(database.getBlocksSince("eth-mainnet", 1_799_999_999), [block]);
    assert.equal(database.getLatestBlockNumber("eth-mainnet"), 123);
    assert.deepEqual(database.getNetworkStatus("eth-mainnet"), status);

    const updatedStatus: StoredNetworkStatus = {
      ...status,
      latestBlockNumber: 125,
      latestBlockTimestamp: 1_800_000_002,
    };
    assert.throws(() => database.saveCollection([
      { ...block, blockNumber: 124 },
      { ...block, blockNumber: 125, timestamp: Number.NaN },
    ], updatedStatus));

    assert.deepEqual(database.getBlocksSince("eth-mainnet", 1_799_999_999), [block]);
    assert.deepEqual(database.getNetworkStatus("eth-mainnet"), status);
  } finally {
    database.close();
  }
});
