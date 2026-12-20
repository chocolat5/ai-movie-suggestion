import type { Grade, RunsResponse } from "./types";

// served by apiPlugin.ts inside the Vite dev server
export async function fetchRuns(): Promise<RunsResponse> {
  const response = await fetch("/eval-api/runs");
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

async function sendGrade(runId: string, grade: Grade) {
  const response = await fetch(`/eval-api/grades/${runId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(grade),
  });
  if (!response.ok) {
    const { error } = await response.json();
    throw new Error(error);
  }
}

let lastSave: Promise<void> = Promise.resolve();

/** one save at a time, so an older grade never overwrites a newer one */
export function putGrade(runId: string, grade: Grade): Promise<void> {
  const save = lastSave.then(() => sendGrade(runId, grade));
  lastSave = save.catch(() => {}); // a failed save must not stop the next one
  return save;
}
