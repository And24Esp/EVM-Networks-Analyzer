import { DatabaseSync } from "node:sqlite";
import type { BlockObservation, StoredNetworkStatus } from "../shared/types.js";

export class MetricsDatabase {
  private readonly database: DatabaseSync;

  constructor(path: string) {
    this.database = new DatabaseSync(path);
    this.database.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS blocks (
        network_slug TEXT NOT NULL,
        block_number INTEGER NOT NULL,
        block_hash TEXT NOT NULL,
        timestamp INTEGER NOT NULL,
        transaction_count INTEGER NOT NULL,
        gas_used TEXT NOT NULL,
        gas_limit TEXT NOT NULL,
        base_fee_wei TEXT,
        observed_at INTEGER NOT NULL,
        PRIMARY KEY (network_slug, block_number)
      ) STRICT;
      CREATE INDEX IF NOT EXISTS blocks_network_timestamp
        ON blocks (network_slug, timestamp);
      CREATE TABLE IF NOT EXISTS network_status (
        network_slug TEXT PRIMARY KEY,
        status TEXT NOT NULL,
        last_attempt_at INTEGER,
        last_success_at INTEGER,
        latest_block_number INTEGER,
        latest_block_timestamp INTEGER,
        error TEXT,
        coverage_warning TEXT
      ) STRICT;
    `);
  }

  saveBlock(block: BlockObservation): void {
    this.database.prepare(`
      INSERT INTO blocks (
        network_slug, block_number, block_hash, timestamp, transaction_count,
        gas_used, gas_limit, base_fee_wei, observed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(network_slug, block_number) DO UPDATE SET
        block_hash = excluded.block_hash,
        timestamp = excluded.timestamp,
        transaction_count = excluded.transaction_count,
        gas_used = excluded.gas_used,
        gas_limit = excluded.gas_limit,
        base_fee_wei = excluded.base_fee_wei,
        observed_at = excluded.observed_at
    `).run(
      block.networkSlug,
      block.blockNumber,
      block.blockHash,
      block.timestamp,
      block.transactionCount,
      block.gasUsed,
      block.gasLimit,
      block.baseFeeWei,
      block.observedAt,
    );
  }

  saveCollection(
    blocks: BlockObservation[],
    status: StoredNetworkStatus,
    deleteAfterBlock?: number,
  ): void {
    this.database.exec("BEGIN");
    try {
      if (deleteAfterBlock !== undefined) {
        this.database.prepare(
          "DELETE FROM blocks WHERE network_slug = ? AND block_number > ?",
        ).run(status.networkSlug, deleteAfterBlock);
      }
      for (const block of blocks) {
        this.saveBlock(block);
      }
      this.saveNetworkStatus(status);
      this.database.exec("COMMIT");
    } catch (error) {
      this.database.exec("ROLLBACK");
      throw error;
    }
  }

  getLatestBlockNumber(networkSlug: string): number | null {
    const row = this.database.prepare(
      "SELECT MAX(block_number) AS blockNumber FROM blocks WHERE network_slug = ?",
    ).get(networkSlug) as { blockNumber: number | null };
    return row.blockNumber;
  }

  getLatestBlock(networkSlug: string): BlockObservation | null {
    const row = this.database.prepare(`
      SELECT network_slug AS networkSlug, block_number AS blockNumber, block_hash AS blockHash,
        timestamp, transaction_count AS transactionCount, gas_used AS gasUsed,
        gas_limit AS gasLimit, base_fee_wei AS baseFeeWei, observed_at AS observedAt
      FROM blocks
      WHERE network_slug = ?
      ORDER BY block_number DESC
      LIMIT 1
    `).get(networkSlug) as BlockObservation | undefined;
    return row ? { ...row } : null;
  }

  deleteBlocksAfter(networkSlug: string, blockNumber: number): void {
    this.database.prepare(
      "DELETE FROM blocks WHERE network_slug = ? AND block_number > ?",
    ).run(networkSlug, blockNumber);
  }

  getBlocksSince(networkSlug: string, sinceTimestamp: number): BlockObservation[] {
    const rows = this.database.prepare(`
      SELECT network_slug AS networkSlug, block_number AS blockNumber, block_hash AS blockHash,
        timestamp, transaction_count AS transactionCount, gas_used AS gasUsed,
        gas_limit AS gasLimit, base_fee_wei AS baseFeeWei, observed_at AS observedAt
      FROM blocks
      WHERE network_slug = ? AND timestamp >= ?
      ORDER BY block_number ASC
    `).all(networkSlug, sinceTimestamp);
    return rows.map((row) => ({
      networkSlug: String(row.networkSlug),
      blockNumber: Number(row.blockNumber),
      blockHash: String(row.blockHash),
      timestamp: Number(row.timestamp),
      transactionCount: Number(row.transactionCount),
      gasUsed: String(row.gasUsed),
      gasLimit: String(row.gasLimit),
      baseFeeWei: row.baseFeeWei === null ? null : String(row.baseFeeWei),
      observedAt: Number(row.observedAt),
    }));
  }

  getNetworkStatus(networkSlug: string): StoredNetworkStatus | null {
    const row = this.database.prepare(`
      SELECT network_slug AS networkSlug, status, last_attempt_at AS lastAttemptAt,
        last_success_at AS lastSuccessAt, latest_block_number AS latestBlockNumber,
        latest_block_timestamp AS latestBlockTimestamp, error,
        coverage_warning AS coverageWarning
      FROM network_status WHERE network_slug = ?
    `).get(networkSlug) as StoredNetworkStatus | undefined;
    return row ? { ...row } : null;
  }

  saveNetworkStatus(status: StoredNetworkStatus): void {
    this.database.prepare(`
      INSERT INTO network_status (
        network_slug, status, last_attempt_at, last_success_at, latest_block_number,
        latest_block_timestamp, error, coverage_warning
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(network_slug) DO UPDATE SET
        status = excluded.status,
        last_attempt_at = excluded.last_attempt_at,
        last_success_at = excluded.last_success_at,
        latest_block_number = excluded.latest_block_number,
        latest_block_timestamp = excluded.latest_block_timestamp,
        error = excluded.error,
        coverage_warning = excluded.coverage_warning
    `).run(
      status.networkSlug,
      status.status,
      status.lastAttemptAt,
      status.lastSuccessAt,
      status.latestBlockNumber,
      status.latestBlockTimestamp,
      status.error,
      status.coverageWarning,
    );
  }

  pruneBlocksBefore(timestamp: number): void {
    this.database.prepare("DELETE FROM blocks WHERE timestamp < ?").run(timestamp);
  }

  close(): void {
    this.database.close();
  }
}
