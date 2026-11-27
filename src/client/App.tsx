import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchOverview } from "./api";
import type { NetworkSummary, OverviewResponse } from "../shared/types";

const WINDOWS = [1, 6, 24] as const;
const REFRESH_INTERVAL_MS = 30_000;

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

function statusLabel(network: NetworkSummary, now: number, staleAfterSeconds: number): { label: string; tone: string } {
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
  selected,
  onSelect,
}: {
  network: NetworkSummary;
  now: number;
  staleAfterSeconds: number;
  selected: boolean;
  onSelect: () => void;
}) {
  const status = statusLabel(network, now, staleAfterSeconds);
  return (
    <button
      className={`network-card ${selected ? "selected" : ""}`}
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
      <p className="network-role">{network.role}</p>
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

function DetailMetrics({ network, now, staleAfterSeconds }: { network: NetworkSummary; now: number; staleAfterSeconds: number }) {
  const status = statusLabel(network, now, staleAfterSeconds);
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
  const [windowHours, setWindowHours] = useState<number>(6);
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [selectedSlug, setSelectedSlug] = useState<string>("eth-mainnet");
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1_000));
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async (signal?: AbortSignal) => {
    setRefreshing(true);
    try {
      const payload = await fetchOverview(windowHours, signal);
      setOverview(payload);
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
      setRefreshing(false);
    }
  }, [windowHours]);

  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal);
    return () => controller.abort();
  }, [refresh]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      void refresh();
    }, REFRESH_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const selectedNetwork = useMemo(
    () => overview?.networks.find((network) => network.slug === selectedSlug) ?? overview?.networks[0] ?? null,
    [overview, selectedSlug],
  );
  const staleAfterSeconds = overview?.staleAfterSeconds ?? 180;
  const healthyCount = overview?.networks.filter((network) => statusLabel(network, now, staleAfterSeconds).tone === "success").length ?? 0;
  const blockCount = overview?.networks.reduce((sum, network) => sum + network.blockCount, 0) ?? 0;

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Chain Pulse home">
          <span className="brand-mark"><span /></span>
          <span>CHAIN<span className="brand-accent">PULSE</span></span>
        </a>
        <div className="topbar-right">
          <span className="read-only-badge"><span /> READ-ONLY MONITOR</span>
          <button className="refresh-button" type="button" onClick={() => void refresh()} disabled={refreshing}>
            <span className={refreshing ? "refresh-icon spinning" : "refresh-icon"}>↻</span>
            Reload view
          </button>
        </div>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow"><span className="eyebrow-line" /> MULTICHAIN OBSERVATORY</p>
          <h1>Networks in motion.</h1>
          <p className="hero-description">
            Compare blockspace, activity, and fee signals across distinct EVM network designs.
            No wallet tracking. No black-box health score.
          </p>
        </div>
        <div className="hero-meta">
          <span className="pulse-ring"><i /></span>
          <div>
            <strong>{healthyCount} <small>/ {overview?.networks.length ?? "—"}</small></strong>
            <span>networks live</span>
          </div>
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
                onClick={() => setWindowHours(hours)}
              >
                {hours}h
              </button>
            ))}
          </div>
          <span className="updated-label">
            {overview ? `Updated ${new Date(overview.generatedAt * 1_000).toLocaleTimeString()}` : "Waiting for data"}
          </span>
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
            {overview.networks.map((network) => (
              <NetworkCard
                key={network.slug}
                network={network}
                now={now}
                staleAfterSeconds={staleAfterSeconds}
                selected={selectedNetwork?.slug === network.slug}
                onSelect={() => setSelectedSlug(network.slug)}
              />
            ))}
          </section>

          {selectedNetwork && (
            <section className="analysis-grid">
              <ActivityChart network={selectedNetwork} windowHours={windowHours} />
              <DetailMetrics network={selectedNetwork} now={now} staleAfterSeconds={staleAfterSeconds} />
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
