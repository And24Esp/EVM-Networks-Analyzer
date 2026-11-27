import type {
  BlockObservation,
  ChartPoint,
  NetworkDefinition,
  NetworkSummary,
  StoredNetworkStatus,
} from "../shared/types.js";

const MAX_CHART_POINTS = 48;
const WEI_PER_GWEI = 1_000_000_000n;

function median(values: number[]): number | null {
  if (values.length === 0) {
    return null;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
}

function gasUtilizationPercent(block: BlockObservation): number {
  const gasLimit = BigInt(block.gasLimit);
  if (gasLimit === 0n) {
    return 0;
  }
  const basisPoints = BigInt(block.gasUsed) * 10_000n / gasLimit;
  return Number(basisPoints) / 100;
}

function baseFeeGwei(baseFeeWei: string | null): number | null {
  if (baseFeeWei === null) {
    return null;
  }
  return Number(BigInt(baseFeeWei)) / Number(WEI_PER_GWEI);
}

function makeChart(blocks: BlockObservation[]): ChartPoint[] {
  const stride = Math.max(1, Math.ceil(blocks.length / MAX_CHART_POINTS));
  const indexes = blocks
    .map((_, index) => index)
    .filter((index) => index % stride === 0 || index === blocks.length - 1);
  return indexes.map((index, chartIndex) => {
    const previousIndex = indexes[chartIndex - 1];
    const hasGap = previousIndex !== undefined && blocks
      .slice(previousIndex, index + 1)
      .some((block, rangeIndex, range) => rangeIndex > 0 && block.blockNumber !== range[rangeIndex - 1].blockNumber + 1);
    const block = blocks[index];
    return {
      timestamp: block.timestamp,
      blockNumber: block.blockNumber,
      transactionCount: block.transactionCount,
      gasUtilizationPercent: gasUtilizationPercent(block),
      baseFeeGwei: baseFeeGwei(block.baseFeeWei),
      segmentStart: chartIndex === 0 || hasGap,
    };
  });
}

export function buildNetworkSummary(
  network: NetworkDefinition,
  status: StoredNetworkStatus | null,
  observations: BlockObservation[],
  windowHours: number,
  now: number,
): NetworkSummary {
  const windowStart = now - windowHours * 60 * 60;
  const blocks = observations
    .filter((block) => block.timestamp >= windowStart && block.timestamp <= now + 60)
    .sort((a, b) => a.blockNumber - b.blockNumber);
  const adjacentIntervals = blocks.slice(1)
    .map((block, index) => ({
      blockDifference: block.blockNumber - blocks[index].blockNumber,
      seconds: block.timestamp - blocks[index].timestamp,
    }));
  const hasBlockGaps = adjacentIntervals.some((interval) => interval.blockDifference !== 1);
  const intervals = adjacentIntervals
    .filter((interval) => interval.blockDifference === 1 && interval.seconds >= 0)
    .map((interval) => interval.seconds);
  const elapsedSeconds = blocks.length > 1
    ? blocks[blocks.length - 1].timestamp - blocks[0].timestamp
    : 0;
  const totalTransactions = blocks.reduce((sum, block) => sum + block.transactionCount, 0);
  const totalGasUsed = blocks.reduce((sum, block) => sum + BigInt(block.gasUsed), 0n);
  const totalGasLimit = blocks.reduce((sum, block) => sum + BigInt(block.gasLimit), 0n);
  const hasBaseFee = blocks.some((block) => block.baseFeeWei !== null);
  const latestBlock = blocks.at(-1);
  const averageBlockInterval = intervals.length > 0
    ? intervals.reduce((sum, seconds) => sum + seconds, 0) / intervals.length
    : null;
  const gasBasisPoints = totalGasLimit > 0n ? totalGasUsed * 10_000n / totalGasLimit : null;
  const coverageWarning = status?.coverageWarning
    ?? (hasBlockGaps ? "Some blocks are missing from this window; throughput is withheld and interval statistics use adjacent observed blocks only." : null);

  return {
    ...network,
    status: status?.status ?? "starting",
    lastAttemptAt: status?.lastAttemptAt ?? null,
    lastSuccessAt: status?.lastSuccessAt ?? null,
    latestBlockNumber: status?.latestBlockNumber ?? latestBlock?.blockNumber ?? null,
    latestBlockTimestamp: status?.latestBlockTimestamp ?? latestBlock?.timestamp ?? null,
    error: status?.error ?? null,
    coverageWarning,
    blockCount: blocks.length,
    averageBlockIntervalSeconds: averageBlockInterval,
    medianBlockIntervalSeconds: median(intervals),
    averageTransactionsPerBlock: blocks.length > 0 ? totalTransactions / blocks.length : null,
    approximateTransactionsPerSecond: elapsedSeconds > 0 && !hasBlockGaps ? totalTransactions / elapsedSeconds : null,
    gasUtilizationPercent: gasBasisPoints === null ? null : Number(gasBasisPoints) / 100,
    latestBaseFeeGwei: latestBlock ? baseFeeGwei(latestBlock.baseFeeWei) : null,
    baseFeeAvailable: hasBaseFee,
    chart: makeChart(blocks),
  };
}
