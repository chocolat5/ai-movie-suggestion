import type { RunLog } from "../types/types";

// scripts/saveRuns.mjs picks up lines with this prefix and saves them
const RUN_LOG_PREFIX = "RUN_LOG ";

export function createRunLog(
  input: RunLog["input"],
  config: RunLog["config"]
): RunLog {
  return {
    id: crypto.randomUUID().slice(0, 8),
    startedAt: new Date().toISOString(),
    input,
    config,
    movies: [],
    claudeCalls: [],
    searches: [],
    claudeOutput: null,
    cards: null,
    error: null,
    durationMs: 0,
  };
}

export function emitRunLog(log: RunLog) {
  console.log(RUN_LOG_PREFIX + JSON.stringify(log));
}
