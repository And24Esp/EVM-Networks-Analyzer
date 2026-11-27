import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import type { NetworkDefinition } from "../shared/types.js";

export const NETWORK_REGISTRY: NetworkDefinition[] = [
  { slug: "eth-mainnet", name: "Ethereum", chainId: "1", role: "Ethereum L1 baseline", environment: "mainnet" },
  { slug: "arb-mainnet", name: "Arbitrum One", chainId: "42161", role: "Optimistic rollup", environment: "mainnet" },
  { slug: "zksync-mainnet", name: "zkSync Era", chainId: "324", role: "ZK rollup", environment: "mainnet" },
  { slug: "polygon-mainnet", name: "Polygon PoS", chainId: "137", role: "Independent PoS EVM network", environment: "mainnet" },
  { slug: "avax-mainnet", name: "Avalanche C-Chain", chainId: "43114", role: "Independent L1 comparison", environment: "mainnet" },
  { slug: "arc-mainnet", name: "Arc", chainId: "5042", role: "Stablecoin-focused L1", environment: "mainnet" },
  { slug: "ronin-mainnet", name: "Ronin", chainId: "2020", role: "Application-focused network", environment: "mainnet" },
  { slug: "astar-mainnet", name: "Astar", chainId: "592", role: "Shared-security example", environment: "mainnet" },
  { slug: "citrea-mainnet", name: "Citrea", chainId: "4114", role: "Bitcoin-settlement rollup example", environment: "mainnet" },
];

function parseInteger(name: string, value: string | undefined, defaultValue: number, minimum: number, maximum: number): number {
  if (value === undefined || value.trim() === "") {
    return defaultValue;
  }
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < minimum || parsed > maximum) {
    throw new Error(`${name} must be an integer between ${minimum} and ${maximum}.`);
  }
  return parsed;
}

function parseSlugs(name: string, value: string): string[] {
  const slugs = [...new Set(value.split(",").map((slug) => slug.trim()).filter(Boolean))];
  if (slugs.length === 0 || slugs.some((slug) => !/^[a-z0-9-]+$/.test(slug))) {
    throw new Error(`${name} must be a comma-separated list of valid lowercase Alchemy network slugs.`);
  }
  return slugs;
}

export interface AppConfig {
  apiKey: string;
  networks: NetworkDefinition[];
  pollIntervalMs: number;
  initialBlocks: number;
  maxBlocksPerPoll: number;
  port: number;
  databasePath: string;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const apiKey = env.ALCHEMY_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("ALCHEMY_API_KEY is missing. Set it in your local .env file.");
  }

  const selectedSlugs = parseSlugs(
    "CHAIN_PULSE_NETWORKS",
    env.CHAIN_PULSE_NETWORKS ?? NETWORK_REGISTRY.map((network) => network.slug).join(","),
  );
  const unknownSlugs = selectedSlugs.filter((slug) => !NETWORK_REGISTRY.some((network) => network.slug === slug));
  if (unknownSlugs.length > 0) {
    throw new Error(`Unknown Chain Pulse network slug(s): ${unknownSlugs.join(", ")}.`);
  }

  const availableSlugs = env.ALCHEMY_NETWORKS
    ? parseSlugs("ALCHEMY_NETWORKS", env.ALCHEMY_NETWORKS)
    : selectedSlugs;
  const unavailableSlugs = selectedSlugs.filter((slug) => !availableSlugs.includes(slug));
  if (unavailableSlugs.length > 0) {
    throw new Error(`Add these Chain Pulse networks to ALCHEMY_NETWORKS in .env: ${unavailableSlugs.join(", ")}.`);
  }

  const port = parseInteger("API_PORT", env.API_PORT, 3001, 1, 65535);
  const dataDirectory = resolve(env.DATA_DIR?.trim() || "data");
  mkdirSync(dataDirectory, { recursive: true });

  const networks = selectedSlugs.map((slug) => {
    const network = NETWORK_REGISTRY.find((candidate) => candidate.slug === slug);
    if (!network) {
      throw new Error(`Unknown Chain Pulse network slug: ${slug}.`);
    }
    return network;
  });

  return {
    apiKey,
    networks,
    pollIntervalMs: parseInteger("POLL_INTERVAL_MS", env.POLL_INTERVAL_MS, 60_000, 15_000, 3_600_000),
    initialBlocks: parseInteger("INITIAL_BLOCKS", env.INITIAL_BLOCKS, 24, 2, 1_000),
    maxBlocksPerPoll: parseInteger("MAX_BLOCKS_PER_POLL", env.MAX_BLOCKS_PER_POLL, 200, 1, 2_000),
    port,
    databasePath: resolve(dataDirectory, "chain-pulse.sqlite"),
  };
}
