import type { RunsResponse } from "./types";

// served by apiPlugin.ts inside the Vite dev server
export async function fetchRuns(): Promise<RunsResponse> {
  const response = await fetch("/eval-api/runs");
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}
