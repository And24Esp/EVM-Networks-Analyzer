import type { OverviewResponse } from "../shared/types";

export async function fetchOverview(windowHours: number, signal?: AbortSignal): Promise<OverviewResponse> {
  const response = await fetch(`/api/overview?windowHours=${windowHours}`, { signal });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: string } | null;
    throw new Error(body?.error ?? `Dashboard request failed with HTTP ${response.status}.`);
  }
  return response.json() as Promise<OverviewResponse>;
}
