export type NetworkStatusKind = "starting" | "ok" | "error";

export interface NetworkDefinition {
  slug: string;
  name: string;
  chainId: string;
  role: string;
  environment: "mainnet" | "testnet";
}

export interface BlockObservation {
  networkSlug: string;
  blockNumber: number;
  blockHash: string;
  timestamp: number;
  transactionCount: number;
  gasUsed: string;
  gasLimit: string;
  baseFeeWei: string | null;
  observedAt: number;
}

export interface StoredNetworkStatus {
  networkSlug: string;
  status: NetworkStatusKind;
  lastAttemptAt: number | null;
  lastSuccessAt: number | null;
  latestBlockNumber: number | null;
  latestBlockTimestamp: number | null;
  error: string | null;
  coverageWarning: string | null;
}

export interface ChartPoint {
  timestamp: number;
  blockNumber: number;
  transactionCount: number;
  gasUtilizationPercent: number;
  baseFeeGwei: number | null;
  segmentStart: boolean;
}

export interface NetworkSummary extends NetworkDefinition {
  status: NetworkStatusKind;
  lastAttemptAt: number | null;
  lastSuccessAt: number | null;
  latestBlockNumber: number | null;
  latestBlockTimestamp: number | null;
  error: string | null;
  coverageWarning: string | null;
  blockCount: number;
  averageBlockIntervalSeconds: number | null;
  medianBlockIntervalSeconds: number | null;
  averageTransactionsPerBlock: number | null;
  approximateTransactionsPerSecond: number | null;
  gasUtilizationPercent: number | null;
  latestBaseFeeGwei: number | null;
  baseFeeAvailable: boolean;
  chart: ChartPoint[];
}

export interface OverviewResponse {
  generatedAt: number;
  windowHours: number;
  staleAfterSeconds: number;
  collectionPaused: boolean;
  networks: NetworkSummary[];
}
