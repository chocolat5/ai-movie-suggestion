import type { Grade, RunsResponse } from "./types";

// served by scripts/evalApiPlugin.ts inside the Vite dev server (same origin)
const BASE = "/eval-api";

async function errorMessage(response: Response) {
  const data = await response.json().catch(() => null);
  return data?.error ?? `HTTP ${response.status}`;
}

export async function fetchRuns(): Promise<RunsResponse> {
  const response = await fetch(`${BASE}/runs`);
  if (!response.ok) throw new Error(await errorMessage(response));
  return response.json();
}

export async function putGrade(runId: string, grade: Grade): Promise<void> {
  const response = await fetch(`${BASE}/grades/${runId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      marks: grade.marks,
      thoughts: grade.thoughts,
      tags: grade.tags,
    }),
  });
  if (!response.ok) throw new Error(await errorMessage(response));
}
