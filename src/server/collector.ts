import type { BlockObservation, NetworkDefinition, StoredNetworkStatus } from "../shared/types.js";
import { MetricsDatabase } from "./database.js";
import { AlchemyRpc } from "./rpc.js";

interface RpcBlock {
  number: string;
  hash: string;
  timestamp: string;
  transactions: unknown[];
  gasUsed: string;
  gasLimit: string;
  baseFeePerGas?: string;
}

function parseHexInteger(value: string, field: string): number {
  const parsed = Number(BigInt(value));
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    throw new Error(`Invalid ${field} returned by RPC.`);
  }
  return parsed;
}

function parseRpcBlock(networkSlug: string, block: RpcBlock, observedAt: number): BlockObservation {
  return {
    networkSlug,
    blockNumber: parseHexInteger(block.number, "block number"),
    blockHash: block.hash,
    timestamp: parseHexInteger(block.timestamp, "block timestamp"),
    transactionCount: block.transactions.length,
    gasUsed: BigInt(block.gasUsed).toString(),
    gasLimit: BigInt(block.gasLimit).toString(),
    baseFeeWei: block.baseFeePerGas === undefined ? null : BigInt(block.baseFeePerGas).toString(),
    observedAt,
  };
}

export class Collector {
  private busy = false;
  private paused = false;

  constructor(
    private readonly networks: NetworkDefinition[],
    private readonly apiKey: string,
    private readonly database: MetricsDatabase,
    private readonly initialBlocks: number,
    private readonly maxBlocksPerPoll: number,
  ) {}

  isPaused(): boolean {
    return this.paused;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  async pollAll(): Promise<void> {
    if (this.paused || this.busy) {
      return;
    }
    this.busy = true;
    try {
      let nextIndex = 0;
      const workers = Array.from({ length: Math.min(3, this.networks.length) }, async () => {
        while (!this.paused && nextIndex < this.networks.length) {
          const network = this.networks[nextIndex++];
          await this.collectNetwork(network);
        }
      });
      await Promise.all(workers);
      this.database.pruneBlocksBefore(Math.floor(Date.now() / 1000) - 48 * 60 * 60);
    } finally {
      this.busy = false;
    }
  }

  private async collectNetwork(network: NetworkDefinition): Promise<void> {
    if (this.paused) {
      return;
    }
    const rpc = new AlchemyRpc(network.slug, this.apiKey);
    const attemptAt = Math.floor(Date.now() / 1000);
    const previousStatus = this.database.getNetworkStatus(network.slug);
    this.database.saveNetworkStatus({
      networkSlug: network.slug,
      status: "starting",
      lastAttemptAt: attemptAt,
      lastSuccessAt: previousStatus?.lastSuccessAt ?? null,
      latestBlockNumber: previousStatus?.latestBlockNumber ?? null,
      latestBlockTimestamp: previousStatus?.latestBlockTimestamp ?? null,
      error: null,
      coverageWarning: null,
    });

    try {
      const chainIdHex = await rpc.call<string>("eth_chainId");
      if (this.paused) {
        return;
      }
      const observedChainId = BigInt(chainIdHex).toString(10);
      if (observedChainId !== network.chainId) {
        throw new Error(`Chain ID mismatch: expected ${network.chainId}, received ${observedChainId}.`);
      }

      const head = await rpc.call<RpcBlock | null>("eth_getBlockByNumber", ["latest", false]);
      if (this.paused) {
        return;
      }
      if (!head) {
        throw new Error("RPC returned no latest block.");
      }
      const headNumber = parseHexInteger(head.number, "block number");
      const previousBlockNumber = this.database.getLatestBlockNumber(network.slug);
      const rewound = previousBlockNumber !== null && previousBlockNumber > headNumber;
      const earliest = previousBlockNumber === null || rewound
        ? Math.max(0, headNumber - this.initialBlocks + 1)
        : Math.max(0, previousBlockNumber - 2);
      const firstBlock = Math.max(earliest, headNumber - this.maxBlocksPerPoll + 1);
      const skipped = previousBlockNumber !== null && !rewound && firstBlock > previousBlockNumber + 1;
      const coverageWarning = rewound
        ? "The observed head moved backward; the recent window was recollected."
        : skipped
          ? `Collection gap: older blocks before ${firstBlock.toLocaleString()} were skipped to stay within the per-poll limit.`
          : null;
      const collectedBlocks: BlockObservation[] = [];
      let latestObserved: BlockObservation | null = null;

      for (let blockNumber = firstBlock; blockNumber <= headNumber; blockNumber += 1) {
        const block = await rpc.call<RpcBlock | null>(
          "eth_getBlockByNumber",
          [`0x${blockNumber.toString(16)}`, false],
        );
        if (this.paused) {
          return;
        }
        if (!block) {
          throw new Error(`RPC returned no block for height ${blockNumber}.`);
        }
        latestObserved = parseRpcBlock(network.slug, block, Math.floor(Date.now() / 1000));
        collectedBlocks.push(latestObserved);
      }

      const latestTimestamp = latestObserved?.timestamp ?? parseHexInteger(head.timestamp, "block timestamp");
      this.database.saveCollection(collectedBlocks, {
        networkSlug: network.slug,
        status: "ok",
        lastAttemptAt: attemptAt,
        lastSuccessAt: Math.floor(Date.now() / 1000),
        latestBlockNumber: latestObserved?.blockNumber ?? headNumber,
        latestBlockTimestamp: latestTimestamp,
        error: null,
        coverageWarning,
      }, rewound ? headNumber : undefined);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown collection error.";
      const latestStored = this.database.getLatestBlock(network.slug);
      this.database.saveNetworkStatus({
        networkSlug: network.slug,
        status: "error",
        lastAttemptAt: attemptAt,
        lastSuccessAt: previousStatus?.lastSuccessAt ?? null,
        latestBlockNumber: latestStored?.blockNumber ?? previousStatus?.latestBlockNumber ?? null,
        latestBlockTimestamp: latestStored?.timestamp ?? previousStatus?.latestBlockTimestamp ?? null,
        error: message,
        coverageWarning: previousStatus?.coverageWarning ?? null,
      });
      console.error(`Collection failed for ${network.slug}: ${message}`);
    }
  }
}
