// Sends every question of the eval set (eval/cases.ts) to /api/chat, one by one,
// and saves the run logs to a new file: logs/eval/<date>_<time>-runs.jsonl
//
// It starts its own server, because the token counts are only in the run log
// that the server prints, not in the response.
import { spawn } from "node:child_process";
import { appendFileSync, mkdirSync } from "node:fs";
import { createInterface } from "node:readline";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";

import type { ChatRequest, RunLog } from "../server/types/index.ts";
import { createRunLog } from "../server/utils/runLog.ts";
import { EVAL_CASES } from "./cases.ts";
import type { EvalCase } from "./types.ts";

// same text as in server/utils/runLog.ts
const RUN_LOG_PREFIX = "RUN_LOG ";
const EVAL_LOG_DIR = "logs/eval";
// not 8787, so that `pnpm dev:api` can stay open
const PORT = "8788";
const SERVER_START_TIMEOUT_MS = 60_000;
const REQUEST_TIMEOUT_MS = 120_000;
const RUN_LOG_TIMEOUT_MS = 5_000;
// this many in a row means that the problem is not the question
const MAX_FAILURES_IN_A_ROW = 3;

function readLimit(): number {
  const { values } = parseArgs({ options: { limit: { type: "string" } } });
  if (values.limit === undefined) return EVAL_CASES.length;

  const limit = Number(values.limit);
  if (!Number.isInteger(limit) || limit < 1) {
    throw new Error("--limit must be a whole number, 1 or more");
  }
  return limit;
}

function startServer() {
  const server = spawn(
    "node_modules/.bin/wrangler",
    [
      "dev",
      "--local",
      "--port",
      PORT,
      "--show-interactive-dev-session",
      "false",
    ],
    // detached: wrangler starts more processes, and stop() must end all of them
    { stdio: ["ignore", "pipe", "inherit"], detached: true }
  );

  /** caseId → the run log the server printed for it */
  const runLogs = new Map<string, RunLog>();

  const ready = new Promise<string>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("The server did not start in time")),
      SERVER_START_TIMEOUT_MS
    );
    server.on("error", reject);
    server.on("exit", () => reject(new Error("The server stopped")));

    createInterface({ input: server.stdout }).on("line", (line) => {
      const url = line.match(/Ready on (http:\/\/\S+?:\d+)/)?.[1];
      if (url) {
        clearTimeout(timer);
        resolve(url);
      }

      const start = line.indexOf(RUN_LOG_PREFIX);
      if (start === -1) return;
      try {
        const run: RunLog = JSON.parse(
          line.slice(start + RUN_LOG_PREFIX.length)
        );
        if (run.input.caseId) runLogs.set(run.input.caseId, run);
      } catch (err) {
        // the question is saved as failed, because its log never arrives
        console.error("Could not read a run log:", err);
      }
    });
  });

  const stop = () => {
    if (server.pid === undefined || server.exitCode !== null) return;
    try {
      process.kill(-server.pid, "SIGTERM"); // minus = the whole process group
    } catch {
      // it has already stopped
    }
  };

  return { ready, runLogs, stop };
}

/** always returns a record, so that a failed question is not lost */
async function runCase(
  evalCase: EvalCase,
  baseUrl: string,
  runLogs: Map<string, RunLog>
): Promise<RunLog> {
  const input: ChatRequest = {
    movieIds: evalCase.movies.map((movie) => movie.id),
    expectation: evalCase.expectation,
    browserLang: "en", // the same for every run, to compare them
    caseId: evalCase.id,
  };

  const startTime = Date.now();
  let problem: string;
  try {
    const response = await fetch(`${baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    await response.text();

    // the log and the response come separately, so the log can be a little later
    const deadline = Date.now() + RUN_LOG_TIMEOUT_MS;
    while (!runLogs.has(evalCase.id) && Date.now() < deadline) await sleep(50);

    const runLog = runLogs.get(evalCase.id);
    if (runLog) return runLog;
    problem = `The server printed no run log (HTTP ${response.status})`;
  } catch (err) {
    problem = `Could not reach the server: ${err}`;
  }

  // the server made no record, so make one with the same shape
  const failed = createRunLog(input, {
    model: "unknown",
    maxTokens: 0,
    prompt: "",
    tools: [],
  });
  failed.error = problem;
  failed.durationMs = Date.now() - startTime;
  return failed;
}

const cases = EVAL_CASES.slice(0, readLimit());
const { ready, runLogs, stop } = startServer();
process.on("exit", stop);
process.on("SIGINT", () => process.exit(130));
process.on("SIGTERM", () => process.exit(143));

const baseUrl = await ready;

// sv-SE gives "2026-12-28 15:30:00" in local time
const startedAt = new Date()
  .toLocaleString("sv-SE")
  .replace(" ", "_")
  .replaceAll(":", "");
const runsFile = `${EVAL_LOG_DIR}/${startedAt}-runs.jsonl`;
mkdirSync(EVAL_LOG_DIR, { recursive: true });

let savedCount = 0;
let failedCount = 0;
let failuresInARow = 0;
for (const [index, evalCase] of cases.entries()) {
  const runLog = await runCase(evalCase, baseUrl, runLogs);
  // save after every question, so that stopping halfway keeps the earlier ones
  appendFileSync(runsFile, `${JSON.stringify(runLog)}\n`);

  savedCount += 1;
  if (runLog.error) {
    failedCount += 1;
    failuresInARow += 1;
  } else {
    failuresInARow = 0;
  }

  const result = runLog.error
    ? `FAILED ${runLog.error}`
    : `${runLog.cards?.length ?? 0} movies, ${(runLog.durationMs / 1000).toFixed(1)}s`;
  console.log(`[${index + 1}/${cases.length}] ${evalCase.id}: ${result}`);

  if (failuresInARow === MAX_FAILURES_IN_A_ROW) {
    console.log(`Stopped: ${MAX_FAILURES_IN_A_ROW} questions failed in a row`);
    break;
  }
}

console.log(
  `Saved ${savedCount} of ${cases.length} runs (${failedCount} failed) to ${runsFile}`
);
if (failedCount > 0) {
  console.log(
    "Do not compare this result with others. Fix the errors, then run all the questions again."
  );
}
process.exit();
