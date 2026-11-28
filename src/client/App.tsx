import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchOverview } from "./api";
import type { NetworkSummary, OverviewResponse } from "../shared/types";

const WINDOWS = [1, 6, 24] as const;
const REFRESH_INTERVAL_MS = 30_000;
const NETWORK_CATEGORIES = [
  { id: "layer1", title: "Layer 1", icon: "🏛️", slugs: ["eth-mainnet", "bnb-mainnet", "polygon-mainnet", "monad-mainnet", "arc-mainnet", "tempo-mainnet"], watchlistSlug: "tempo-mainnet" },
  { id: "layer2", title: "Layer 2", icon: "🔗", slugs: ["base-mainnet", "zksync-mainnet", "robinhood-mainnet"], watchlistSlug: "robinhood-mainnet" },
  { id: "application", title: "Consumer & gaming ecosystems", icon: "🎮", slugs: ["ronin-mainnet", "abstract-mainnet", "mythos-mainnet"], watchlistSlug: "mythos-mainnet" },
] as const;
const GITHUB_PROFILE = "https://github.com/And24Esp";

function GithubContact() {
  return (
    <aside className="info-contact">
      <div>
        <span className="eyebrow">OPEN RESEARCH</span>
        <p>Have a network or metric to suggest? Get in touch on GitHub.</p>
      </div>
      <a href={GITHUB_PROFILE} target="_blank" rel="noreferrer">
        @And24Esp <span aria-hidden="true">↗</span>
      </a>
    </aside>
  );
}

function AboutNetworksPage() {
  return (
    <article className="info-page">
      <header className="info-intro">
        <span className="eyebrow">COHORT DESIGN / 12 NETWORKS</span>
        <h1>About the networks</h1>
        <p>
          The following 6/3/3 balance gives the dashboard a broad Layer 1 baseline, a focused Layer 2 comparison, and
          room for application-led networks that may behave differently from general-purpose chains.
          Established ecosystems provide context for newer or more specialized ones. The goal is to
          explore different patterns, not rank networks; all observations use standard, read-only RPC.
        </p>
      </header>

      <section className="network-rationale" aria-label="Network category rationale">
        <div className="rationale-index">01</div>
        <div className="rationale-content">
          <span className="eyebrow">BASE-LAYER COMPARISONS</span>
          <h2>Layer 1</h2>
          <p>
            Six networks make this the broadest comparison group. Ethereum is the familiar reference;
            BNB Smart Chain and Polygon add established, active EVM ecosystems, while Monad brings a
            newer high-throughput design. Arc and Tempo add Layer 1s built around payment activity, so
            their fee and usage patterns can be considered alongside general-purpose chains. Tempo is
            on the Watchlist as a network to follow as that ecosystem develops.
          </p>
          <ul><li>Ethereum</li><li>BNB Smart Chain</li><li>Polygon</li><li>Monad</li><li>Arc</li><li>Tempo (Watchlist)</li></ul>
        </div>
      </section>

      <section className="network-rationale" aria-label="Layer 2 rationale">
        <div className="rationale-index">02</div>
        <div className="rationale-content">
          <span className="eyebrow">ROLLUP DESIGNS</span>
          <h2>Layer 2</h2>
          <p>
            Three networks keep the scaling comparison focused while representing different approaches:
            Base uses the OP Stack, ZKsync is a ZK rollup, and Robinhood Chain is Arbitrum-based with a
            finance-oriented focus. Robinhood Chain is on the Watchlist as a specialized ecosystem to
            observe. Block-level activity alone cannot describe settlement costs or the full L2 pipeline.
          </p>
          <ul><li>Base</li><li>ZKsync</li><li>Robinhood Chain (Watchlist)</li></ul>
        </div>
      </section>

      <section className="network-rationale" aria-label="Application rationale">
        <div className="rationale-index">03</div>
        <div className="rationale-content">
          <span className="eyebrow">USE-CASE LENS</span>
          <h2>Consumer & gaming ecosystems</h2>
          <p>
            This group looks at networks shaped around particular audiences and use cases: Ronin and
            Mythos are associated with gaming, while Abstract focuses on consumer applications. Mythos
            is on the Watchlist as a gaming-oriented ecosystem to follow. Abstract is technically a
            ZK-rollup L2; it sits here because this grouping is about application focus, not protocol layer.
          </p>
          <ul><li>Ronin</li><li>Abstract</li><li>Mythos (Watchlist)</li></ul>
        </div>
      </section>

      <p className="info-caveat">
        These categories are working lenses for comparison, not exclusive technical taxonomies. Some
        networks fit more than one: Abstract is a ZK-rollup L2, though it is grouped under Consumer & gaming
        ecosystems here because of its use-case focus. Traffic, maturity, and architecture vary across the cohort
        and can change over time, so read the categories as context rather than verdicts. “Watchlist”
        identifies Tempo, Robinhood Chain, and Mythos for closer observation; it does not claim they
        currently have low traffic or promise future potential. Confirm current network documentation
        before drawing conclusions.
      </p>
      <GithubContact />
    </article>
  );
}

const METRIC_RATIONALE = [
  {
    number: "01",
    name: "Block interval",
    unit: "seconds",
    description: "Mean and median timestamp differences between adjacent observed blocks. Gaps are excluded; cadence is not finality or user-perceived latency.",
  },
  {
    number: "02",
    name: "Transactions per block",
    unit: "transactions",
    description: "Counts transactions in each observed block and summarizes them over the selected window. Empty blocks are valid observations.",
  },
  {
    number: "03",
    name: "Approximate throughput",
    unit: "transactions / second",
    description: "Total transactions divided by elapsed block time, shown only when the observed range has no missing block numbers. Batching and rollup semantics vary.",
  },
  {
    number: "04",
    name: "Gas utilization",
    unit: "percent",
    description: "Total gas used divided by total gas limit across observed blocks. Gas units and block-limit policy differ, so within-network trends are often more useful than raw cross-chain comparisons.",
  },
  {
    number: "05",
    name: "Latest base fee",
    unit: "gwei, when reported",
    description: "The latest block baseFeePerGas value where the network provides it. It may be unavailable or have chain-specific semantics; it is not replaced with a gas-price estimate.",
  },
  {
    number: "06",
    name: "Freshness & coverage",
    unit: "time / observed blocks",
    description: "Collection age, latest block time, sample count, and gaps or errors make the limits of each reading visible. Missing or failed data is never presented as zero.",
  },
];

function AboutMetricsPage() {
  return (
    <article className="info-page metrics-info-page">
      <header className="info-intro">
        <span className="eyebrow">MEASUREMENT NOTES / READ BEFORE COMPARING</span>
        <h1>About the metrics</h1>
        <p>
          These are transparent, chain-level observations over a selected time window, not a composite
          health score. Each value should be read with its unit, sample coverage, and network context.
        </p>
      </header>

      <section className="metric-rationale-list" aria-label="Metric definitions and limitations">
        {METRIC_RATIONALE.map((metric) => (
          <div className="metric-rationale" key={metric.number}>
            <span className="rationale-index">{metric.number}</span>
            <div className="metric-rationale-heading">
              <h2>{metric.name}</h2>
              <span>{metric.unit}</span>
            </div>
            <p>{metric.description}</p>
          </div>
        ))}
      </section>

      <p className="info-caveat">
        Compare trends over consistent windows, not raw block heights or isolated values. A low count is
        not a health verdict; timestamp cadence does not establish finality. These signals describe only
        what the collector observed through the configured RPC provider.
      </p>
      <GithubContact />
    </article>
  );
}

function formatNumber(value: number | null, maximumFractionDigits = 1): string {
  if (value === null || !Number.isFinite(value)) {
    return "—";
  }
  return new Intl.NumberFormat(undefined, { maximumFractionDigits }).format(value);
}

function formatGwei(value: number | null): string {
  if (value === null || !Number.isFinite(value)) {
    return "Not reported";
  }
  return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 6 }).format(value)} gwei`;
}

function formatTime(seconds: number | null): string {
  if (seconds === null) {
    return "—";
  }
  if (seconds === 0) {
    return "<1 s";
  }
  return `${formatNumber(seconds, 2)} s`;
}

function formatFreshness(timestamp: number | null, now: number): string {
  if (timestamp === null) {
    return "No successful collection";
  }
  const ageSeconds = Math.max(0, now - timestamp);
  if (ageSeconds < 60) {
    return `${ageSeconds}s ago`;
  }
  if (ageSeconds < 3_600) {
    return `${Math.floor(ageSeconds / 60)}m ago`;
  }
  return `${Math.floor(ageSeconds / 3_600)}h ago`;
}

function fullDate(timestamp: number | null): string {
  return timestamp === null ? "No observation yet" : new Date(timestamp * 1_000).toLocaleString();
}

function statusLabel(network: NetworkSummary, now: number, staleAfterSeconds: number, paused: boolean): { label: string; tone: string } {
  if (paused) {
    return { label: "Paused", tone: "paused" };
  }
  if (network.status === "error") {
    return { label: "Collection error", tone: "error" };
  }
  if (network.status === "starting") {
    return { label: "Collecting", tone: "pending" };
  }
  if (network.lastSuccessAt !== null && now - network.lastSuccessAt > staleAfterSeconds) {
    return { label: "Stale", tone: "warning" };
  }
  return { label: "Live", tone: "success" };
}

function NetworkCard({
  network,
  now,
  staleAfterSeconds,
  paused,
  category,
  categoryIcon,
  watchlist,
  selected,
  onSelect,
}: {
  network: NetworkSummary;
  now: number;
  staleAfterSeconds: number;
  paused: boolean;
  category: string;
  categoryIcon: string;
  watchlist: boolean;
  selected: boolean;
  onSelect: () => void;
}) {
  const status = statusLabel(network, now, staleAfterSeconds, paused);
  return (
    <button
      className={`network-card category-${category} ${selected ? "selected" : ""}`}
      onClick={onSelect}
      type="button"
      aria-pressed={selected}
    >
      <div className="network-card-heading">
        <div className="network-mark">{network.name.slice(0, 1)}</div>
        <div className="network-title">
          <strong>{network.name}</strong>
          <span>{network.slug}</span>
        </div>
        <span className={`status-pill ${status.tone}`}>
          <i />
          {status.label}
        </span>
      </div>
      <p className="network-role">
        {categoryIcon} {network.role}
        {watchlist && <span className="watchlist-badge">WATCHLIST</span>}
      </p>
      <div className="network-card-metrics">
        <div>
          <span>Approx. TPS</span>
          <strong>{formatNumber(network.approximateTransactionsPerSecond, 3)}</strong>
        </div>
        <div>
          <span>Gas used</span>
          <strong>{network.gasUtilizationPercent === null ? "—" : `${formatNumber(network.gasUtilizationPercent)}%`}</strong>
        </div>
        <div>
          <span>Block interval</span>
          <strong>{formatTime(network.medianBlockIntervalSeconds)}</strong>
        </div>
      </div>
      {network.error && <p className="network-error">{network.error}</p>}
      {network.coverageWarning && <p className="network-warning">{network.coverageWarning}</p>}
      <div className="network-card-footer">
        <span>Chain ID {network.chainId}</span>
        <span>{formatFreshness(network.lastSuccessAt, now)}</span>
      </div>
    </button>
  );
}

function ActivityChart({ network, windowHours }: { network: NetworkSummary; windowHours: number }) {
  const width = 760;
  const height = 220;
  const left = 48;
  const right = 12;
  const top = 12;
  const bottom = 30;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const firstTimestamp = network.chart[0]?.timestamp ?? 0;
  const lastTimestamp = network.chart.at(-1)?.timestamp ?? firstTimestamp;
  const timeRange = Math.max(1, lastTimestamp - firstTimestamp);
  const maximumTransactions = Math.max(1, ...network.chart.map((point) => point.transactionCount));
  const points = network.chart.map((point) => ({
    ...point,
    x: left + ((point.timestamp - firstTimestamp) / timeRange) * plotWidth,
    y: top + plotHeight - (point.transactionCount / maximumTransactions) * plotHeight,
  }));
  const segments: typeof points[] = [];
  for (const point of points) {
    if (point.segmentStart || segments.length === 0) {
      segments.push([point]);
    } else {
      segments[segments.length - 1].push(point);
    }
  }
  const paths = segments.map((segment) => {
    const line = segment.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`).join(" ");
    const area = `${line} L ${segment.at(-1)!.x} ${top + plotHeight} L ${segment[0].x} ${top + plotHeight} Z`;
    return { line, area };
  });
  const xTicks = [0, 0.5, 1].map((fraction) => ({
    x: left + fraction * plotWidth,
    label: new Date((firstTimestamp + fraction * timeRange) * 1_000).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    }),
  }));
  const yTicks = [0, 0.5, 1].map((fraction) => ({
    y: top + fraction * plotHeight,
    label: formatNumber(maximumTransactions * (1 - fraction), 0),
  }));
  return (
    <section className="panel activity-panel">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">NETWORK ACTIVITY</span>
          <h2>{network.name}</h2>
        </div>
        <span className="chart-caption">Tx / observed block · {windowHours}h window · {network.blockCount} samples</span>
      </div>
      {points.length < 2 ? (
        <div className="chart-empty">
          {points.length === 0 ? "Waiting for the first block observations." : "More observations are needed to draw a trend."}
        </div>
      ) : (
        <div className="chart-wrap">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label={`Transactions per block on ${network.name} during the last ${windowHours} hours`}
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="activityFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#84f3d0" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#84f3d0" stopOpacity="0.01" />
              </linearGradient>
            </defs>
            {yTicks.map((tick) => (
              <g key={tick.y}>
                <line x1={left} x2={width - right} y1={tick.y} y2={tick.y} stroke="#202a36" />
                <text x={left - 8} y={tick.y + 4} textAnchor="end" fill="#8290a1" fontSize="11">{tick.label}</text>
              </g>
            ))}
            {paths.map((path, index) => (
              <g key={index}>
                <path d={path.area} fill="url(#activityFill)" />
                <path d={path.line} fill="none" stroke="#84f3d0" strokeWidth="2" vectorEffect="non-scaling-stroke" />
              </g>
            ))}
            {points.map((point) => (
              <circle key={point.blockNumber} cx={point.x} cy={point.y} r="2.5" fill="#a2ffe0">
                <title>
                  Block {point.blockNumber.toLocaleString()} · {point.transactionCount} transactions · {new Date(point.timestamp * 1_000).toLocaleString()}
                </title>
              </circle>
            ))}
            {xTicks.map((tick) => (
              <text key={tick.x} x={tick.x} y={height - 7} textAnchor="middle" fill="#8290a1" fontSize="11">{tick.label}</text>
            ))}
          </svg>
        </div>
      )}
      <div className="chart-footnote">
        <span>Latest block <b>{network.latestBlockNumber?.toLocaleString() ?? "—"}</b></span>
        <span>Observed <b>{fullDate(network.latestBlockTimestamp)}</b></span>
      </div>
    </section>
  );
}

function DetailMetrics({ network, now, staleAfterSeconds, paused }: { network: NetworkSummary; now: number; staleAfterSeconds: number; paused: boolean }) {
  const status = statusLabel(network, now, staleAfterSeconds, paused);
  return (
    <section className="panel detail-panel">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">SELECTED NETWORK</span>
          <h2>At a glance</h2>
        </div>
        <span className={`status-pill ${status.tone}`}>
          <i />
          {status.label}
        </span>
      </div>
      <div className="detail-grid">
        <div className="detail-metric">
          <span>Median block interval</span>
          <strong>{formatTime(network.medianBlockIntervalSeconds)}</strong>
        </div>
        <div className="detail-metric">
          <span>Average transactions / block</span>
          <strong>{formatNumber(network.averageTransactionsPerBlock, 1)}</strong>
        </div>
        <div className="detail-metric">
          <span>Approximate throughput</span>
          <strong>{formatNumber(network.approximateTransactionsPerSecond, 3)} <small>tx/s</small></strong>
        </div>
        <div className="detail-metric">
          <span>Latest base fee</span>
          <strong className="small-value">{formatGwei(network.latestBaseFeeGwei)}</strong>
        </div>
        <div className="detail-metric">
          <span>Window blocks sampled</span>
          <strong>{network.blockCount.toLocaleString()}</strong>
        </div>
        <div className="detail-metric">
          <span>Gas used / limit</span>
          <strong>{network.gasUtilizationPercent === null ? "—" : `${formatNumber(network.gasUtilizationPercent)}%`}</strong>
        </div>
      </div>
      <p className="detail-footnote">
        Updated {formatFreshness(network.lastSuccessAt, now)}. Metrics describe the observed window; they are not a security or finality assessment.
      </p>
    </section>
  );
}

export function App() {
  const [activeView, setActiveView] = useState<"dashboard" | "networks" | "metrics">("dashboard");
  const [windowHours, setWindowHours] = useState<number>(6);
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [selectedSlug, setSelectedSlug] = useState<string>("eth-mainnet");
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1_000));
  const [loading, setLoading] = useState(true);
  const [paused, setPaused] = useState(false);
  const [changingPause, setChangingPause] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pauseControlVersion = useRef(0);

  const refresh = useCallback(async (signal?: AbortSignal) => {
    const requestVersion = pauseControlVersion.current;
    try {
      const payload = await fetchOverview(windowHours, signal);
      setOverview(payload);
      if (requestVersion === pauseControlVersion.current) {
        setPaused(payload.collectionPaused);
      }
      setSelectedSlug((current) => payload.networks.some((network) => network.slug === current)
        ? current
        : payload.networks[0]?.slug ?? "");
      setError(null);
      setNow(Math.floor(Date.now() / 1_000));
    } catch (caught) {
      if (caught instanceof Error && caught.name === "AbortError") {
        return;
      }
      setError(caught instanceof Error ? caught.message : "Unable to load the dashboard.");
    } finally {
      setLoading(false);
    }
  }, [windowHours]);

  useEffect(() => {
    if (paused) {
      return;
    }
    const controller = new AbortController();
    void refresh(controller.signal);
    return () => controller.abort();
  }, [refresh, paused]);

  useEffect(() => {
    if (paused) {
      return;
    }
    const timer = window.setInterval(() => {
      void refresh();
    }, REFRESH_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [refresh, paused]);

  const toggleCollection = async () => {
    setChangingPause(true);
    try {
      const response = await fetch("/api/collection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paused: !paused }),
      });
      const result = await response.json() as { paused?: boolean; error?: string };
      if (!response.ok || typeof result.paused !== "boolean") {
        throw new Error(result.error ?? `Collection control failed with HTTP ${response.status}.`);
      }
      pauseControlVersion.current += 1;
      setPaused(result.paused);
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to change collection state.");
    } finally {
      setChangingPause(false);
    }
  };

  const selectedNetwork = useMemo(
    () => overview?.networks.find((network) => network.slug === selectedSlug) ?? overview?.networks[0] ?? null,
    [overview, selectedSlug],
  );
  const staleAfterSeconds = overview?.staleAfterSeconds ?? 180;
  const healthyCount = overview?.networks.filter((network) => statusLabel(network, now, staleAfterSeconds, false).tone === "success").length ?? 0;
  const blockCount = overview?.networks.reduce((sum, network) => sum + network.blockCount, 0) ?? 0;
  const updatedAt = overview ? new Date(overview.generatedAt * 1_000) : null;

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Chain Pulse home">
          <span className="brand-mark"><span /></span>
          <span>CHAIN<span className="brand-accent">PULSE</span></span>
        </a>
        <nav className="topbar-nav" aria-label="Main navigation">
          {([
            ["dashboard", "Dashboard"],
            ["networks", "About the networks"],
            ["metrics", "About the metrics"],
          ] as const).map(([view, label]) => (
            <button
              key={view}
              type="button"
              className={activeView === view ? "active" : ""}
              aria-current={activeView === view ? "page" : undefined}
              onClick={() => setActiveView(view)}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="topbar-right">
          <div className="header-updated" aria-live="polite">
            <span>UPDATED</span>
            <time dateTime={updatedAt?.toISOString()}>
              {updatedAt?.toLocaleTimeString() ?? "Waiting for data"}
            </time>
          </div>
          <button className="refresh-button" type="button" onClick={() => void toggleCollection()} disabled={changingPause} aria-pressed={paused} aria-label={paused ? "Resume network collection" : "Pause network collection"}>
            <span className="refresh-icon" aria-hidden="true">{paused ? "▶" : "Ⅱ"}</span>
            {paused ? "Resume" : "Pause"}
          </button>
        </div>
      </header>

      {activeView === "dashboard" ? (
        <>
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow"><span className="eyebrow-line" /> MULTICHAIN OBSERVATORY</p>
          <h1>Networks in motion.</h1>
          <p className="hero-description">
            Compare blockspace, activity, and fee signals across distinct EVM network designs.
          </p>
        </div>
        <div className="hero-meta">
          <span className="pulse-ring"><i /></span>
          <div>
            <strong>{healthyCount} <small>/ {overview?.networks.length ?? "—"}</small></strong>
            <span>networks live</span>
          </div>
          <span className="read-only-badge hero-read-only-badge"><span /> READ-ONLY MONITOR</span>
        </div>
      </section>

      <section className="toolbar" aria-label="Dashboard controls">
        <div className="toolbar-label">
          <span className="eyebrow">NETWORK OVERVIEW</span>
          <span className="coverage-label">
            {overview ? `${blockCount.toLocaleString()} blocks in view` : "Preparing first observations"}
          </span>
        </div>
        <div className="toolbar-controls">
          <div className="window-switcher" role="group" aria-label="Observation window">
            {WINDOWS.map((hours) => (
              <button
                key={hours}
                type="button"
                className={windowHours === hours ? "active" : ""}
                aria-pressed={windowHours === hours}
                disabled={paused}
                onClick={() => setWindowHours(hours)}
              >
                {hours}h
              </button>
            ))}
          </div>
        </div>
      </section>

      {error && (
        <div className="global-error" role="alert">
          <strong>Dashboard update failed.</strong> {error} Existing observations remain visible where available.
        </div>
      )}

      {loading && !overview ? (
        <section className="loading-state" aria-live="polite">
          <div className="loading-orbit"><span /></div>
          <h2>Connecting to your network cohort</h2>
          <p>Initial block observations are collected in the background. This can take a moment.</p>
        </section>
      ) : overview?.networks.length ? (
        <>
          <section className="network-grid" aria-label="Configured networks">
            {NETWORK_CATEGORIES.flatMap((category) =>
              category.slugs.map((slug) => {
                const network = overview.networks.find((candidate) => candidate.slug === slug);
                return network ? (
                  <NetworkCard
                    key={network.slug}
                    network={network}
                    now={now}
                    staleAfterSeconds={staleAfterSeconds}
                    paused={paused}
                    category={category.id}
                    categoryIcon={category.icon}
                    watchlist={category.watchlistSlug === network.slug}
                    selected={selectedNetwork?.slug === network.slug}
                    onSelect={() => setSelectedSlug(network.slug)}
                  />
                ) : null;
              }),
            )}
          </section>

          {selectedNetwork && (
            <section className="analysis-grid">
              <ActivityChart network={selectedNetwork} windowHours={windowHours} />
              <DetailMetrics network={selectedNetwork} now={now} staleAfterSeconds={staleAfterSeconds} paused={paused} />
            </section>
          )}
        </>
      ) : error ? (
        <section className="loading-state">
          <h2>Unable to load network data</h2>
          <p>Check that the application server is running and Alchemy configuration is valid, then refresh.</p>
        </section>
      ) : (
        <section className="loading-state">
          <h2>No networks configured</h2>
          <p>Check CHAIN_PULSE_NETWORKS and the corresponding Alchemy access in your local .env file.</p>
        </section>
      )}
        </>
      ) : activeView === "networks" ? (
        <AboutNetworksPage />
      ) : (
        <AboutMetricsPage />
      )}

      <footer className="footer">
        <div className="footer-note">
          <span className="footer-icon">i</span>
          <p>
            Signals are descriptive, not a chain-health or security verdict. Block cadence, gas units,
            fee rules, and finality differ by network. Missing data is shown as unavailable—not zero.
          </p>
        </div>
        <div className="footer-meta">
          <span>READ-ONLY RPC</span>
          <span className="footer-dot" />
          <span>{overview?.windowHours ?? windowHours}H OBSERVATION WINDOW</span>
        </div>
      </footer>
    </main>
  );
}
