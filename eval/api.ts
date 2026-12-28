import type { Grade, RunsResponse } from "./types";

/** a link in RunFileList loads the page again, so this never changes */
export const openFile =
  new URLSearchParams(window.location.search).get("file") ?? "runs.jsonl";

const fileQuery = `?file=${encodeURIComponent(openFile)}`;

// served by apiPlugin.ts inside the Vite dev server
export async function fetchRuns(): Promise<RunsResponse> {
  const response = await fetch(`/eval-api/runs${fileQuery}`);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

async function sendGrade(runId: string, grade: Grade) {
  const response = await fetch(`/eval-api/grades/${runId}${fileQuery}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(grade),
    keepalive: true, // finish the save even if a link to another file is clicked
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
