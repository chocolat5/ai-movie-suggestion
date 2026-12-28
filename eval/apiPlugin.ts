// Dev-only API for the run viewer. It runs inside the Vite dev server,
// which is Node, so it can read and write local files (the browser and the Worker cannot).
//
// GET /eval-api/runs          → the runs of one file, their grades and the list of files
// PUT /eval-api/grades/:runId → save the grade of one run
//
// Both take ?file=, a name from the list. Without it: logs/runs.jsonl
import {
  existsSync,
  readdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { readFile } from "node:fs/promises";
import type { ServerResponse } from "node:http";
import { resolve } from "node:path";
import { json } from "node:stream/consumers";
import type { Plugin } from "vite";

import type { RunLog } from "../server/types";
import type { Grade, RunFileInfo, RunsResponse, RunView } from "./types";

const LOG_DIR = "logs";
const DEFAULT_FILE = "runs.jsonl";

/**
 * the files the viewer can open, as paths inside logs/
 * logs/archive is left out: its runs have an older shape
 */
function listRunFiles(logDir: string): RunFileInfo[] {
  const evalDir = resolve(logDir, "eval");
  const evalFiles = existsSync(evalDir)
    ? readdirSync(evalDir).filter((name) => name.endsWith("-runs.jsonl"))
    : [];
  // the names start with the date, so this is newest first
  evalFiles.sort().reverse();

  return [
    DEFAULT_FILE,
    ...evalFiles.map((name) => `eval/${name}`),
    "dummy/runs.jsonl",
  ]
    .filter((name) => existsSync(resolve(logDir, name)))
    .map((name) => {
      const lines = readFileSync(resolve(logDir, name), "utf8").split("\n");
      return { name, runCount: lines.filter((line) => line.trim()).length };
    });
}

/** throws when the line is not JSON or is not a run */
function parseRun(line: string): RunView {
  const run: RunLog = JSON.parse(line);
  if (typeof run.id !== "string") throw new Error("the run has no id");

  const sumTokens = (key: "inputTokens" | "outputTokens") =>
    run.claudeCalls.reduce((sum, call) => sum + call[key], 0);

  return {
    id: run.id,
    startedAt: run.startedAt,
    movies: run.movies.map(({ title, year }) => ({ title, year })),
    expectation: run.input.expectation,
    cards: (run.cards ?? []).map(({ title, year, posterPath }) => ({
      title,
      year,
      posterPath,
    })),
    model: run.config.model,
    inputTokens: sumTokens("inputTokens"),
    outputTokens: sumTokens("outputTokens"),
    durationMs: run.durationMs,
    error: run.error,
  };
}

type RunFile = Pick<RunsResponse, "runs" | "brokenLines">;
type Grades = RunsResponse["grades"];

async function readRuns(file: string): Promise<RunFile> {
  const result: RunFile = { runs: [], brokenLines: [] };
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

function readGrades(file: string): Grades {
  if (!existsSync(file)) return {};
  return JSON.parse(readFileSync(file, "utf8"));
}

/**
 * The sync functions are on purpose: nothing else runs between the read and
 * the rename, so two quick saves cannot overwrite each other.
 */
function saveGrade(file: string, runId: string, grade: Grade) {
  const grades = readGrades(file);
  grades[runId] = grade;

  // write a new file first, then swap it in: if the write stops halfway,
  // grades.json still has the old content
  const tempFile = `${file}.tmp`;
  writeFileSync(tempFile, `${JSON.stringify(grades, null, 2)}\n`);
  renameSync(tempFile, file);
}

const MARKS: unknown[] = ["o", "x", "-", null];

/** false = the grade is not saved at all */
function isGrade(body: unknown, cardCount: number): body is Grade {
  if (typeof body !== "object" || body === null) return false;
  const { marks, note } = body as Record<string, unknown>;
  if (typeof note !== "string") return false;

  if (!Array.isArray(marks)) return false;
  if (marks.length !== cardCount) return false;
  if (!marks.every((mark) => MARKS.includes(mark))) return false;

  return true;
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
      const logDir = resolve(server.config.root, LOG_DIR);

      server.middlewares.use("/eval-api", async (req, res) => {
        try {
          const url = new URL(req.url ?? "/", "http://localhost");
          const file = url.searchParams.get("file") ?? DEFAULT_FILE;
          const files = listRunFiles(logDir);
          // only names from the list, so that "../" cannot leave logs/
          if (
            file !== DEFAULT_FILE &&
            !files.some(({ name }) => name === file)
          ) {
            sendJson(res, 404, { error: `unknown file: ${file}` });
            return;
          }
          const runsFile = resolve(logDir, file);
          // the grades are next to the runs: X-runs.jsonl → X-grades.json
          const gradesFile = runsFile.replace(/runs\.jsonl$/, "grades.json");

          if (req.method === "GET" && url.pathname === "/runs") {
            const { runs, brokenLines } = await readRuns(runsFile);
            const grades = readGrades(gradesFile);
            sendJson(res, 200, { files, runs, brokenLines, grades });
            return;
          }

          const runId = url.pathname.match(/^\/grades\/([^/]+)$/)?.[1];
          if (req.method === "PUT" && runId) {
            const { runs } = await readRuns(runsFile);
            const run = runs.find((run) => run.id === runId);
            const body = await json(req).catch(() => null); // null = not JSON
            if (!run || !isGrade(body, run.cards.length)) {
              sendJson(res, 400, { error: "invalid grade, nothing was saved" });
              return;
            }
            saveGrade(gradesFile, runId, {
              marks: body.marks,
              note: body.note,
            });
            sendJson(res, 200, { ok: true });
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
