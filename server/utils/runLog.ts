import type Anthropic from "@anthropic-ai/sdk";

import type { ClaudeCallLog, RunLog } from "../types";

// scripts/saveRuns.mjs picks up only the lines that start with this
const RUN_LOG_PREFIX = "RUN_LOG ";

/**
 * make the empty record at the start of a request
 * /api/chat fills it step by step, then calls emitRunLog once at the end
 */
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

/**
 * turn one Claude response into one item of runLog.claudeCalls
 */
export function toClaudeCallLog(
  phase: ClaudeCallLog["phase"],
  response: Anthropic.Message,
  durationMs: number
): ClaudeCallLog {
  return {
    phase,
    stopReason: response.stop_reason,
    inputTokens: response.usage.input_tokens,
    outputTokens: response.usage.output_tokens,
    durationMs,
    content: response.content,
  };
}

/**
 * Workers cannot write local files, so print it as one line instead
 */
export function emitRunLog(log: RunLog) {
  console.log(RUN_LOG_PREFIX + JSON.stringify(log));
}
