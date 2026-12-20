// Dev-only API for the run viewer. It runs inside the Vite dev server,
// which is Node, so it can read local files (the browser and the Worker cannot).
//
// GET /eval-api/runs → the runs in logs/runs.jsonl
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import type { ServerResponse } from "node:http";
import { resolve } from "node:path";
import type { Plugin } from "vite";

import type { RunLog } from "../server/types";
import type { RunsResponse, RunView } from "./types";

// set EVAL_LOG_DIR to try the viewer with a copy of the logs
const LOG_DIR = process.env.EVAL_LOG_DIR ?? "logs";

/** throws when the line is not JSON or is not a run */
function parseRun(line: string): RunView {
  const run: RunLog = JSON.parse(line);
  if (typeof run.id !== "string") throw new Error("the run has no id");

  return {
    id: run.id,
    startedAt: run.startedAt,
    movies: run.movies.map(({ id, title, year }) => ({ id, title, year })),
    expectation: run.input.expectation,
    cards: (run.cards ?? []).map(({ id, title, year, posterPath }) => ({
      id,
      title,
      year,
      posterPath,
    })),
    error: run.error,
  };
}

async function readRuns(file: string): Promise<RunsResponse> {
  const result: RunsResponse = { runs: [], brokenLines: [] };
  // the file does not exist until the first run is saved
  if (!existsSync(file)) return result;

  const lines = (await readFile(file, "utf8")).split("\n");
  lines.forEach((line, index) => {
    if (!line.trim()) return;
    try {
      result.runs.push(parseRun(line));
    } catch (err) {
      // one broken line must not hide the other runs
      result.brokenLines.push({ lineNumber: index + 1, error: String(err) });
    }
  });

  // saveRuns.mjs adds new runs at the end
  result.runs.reverse();
  return result;
}

function sendJson(res: ServerResponse, status: number, data: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(data));
}

export function evalApiPlugin(): Plugin {
  return {
    name: "eval-api",
    apply: "serve", // `pnpm dev` only, never in `pnpm build`
    configureServer(server) {
      const runsFile = resolve(server.config.root, LOG_DIR, "runs.jsonl");

      server.middlewares.use("/eval-api", async (req, res) => {
        try {
          if (req.method === "GET" && req.url === "/runs") {
            sendJson(res, 200, await readRuns(runsFile));
            return;
          }
          sendJson(res, 404, { error: "not found" });
        } catch (err) {
          sendJson(res, 500, { error: String(err) });
        }
      });
    },
  };
}
