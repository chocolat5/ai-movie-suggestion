// Dev-only API for the run viewer (eval.html). It runs inside the Vite dev server,
// which is Node, so it can read and write local files (the Worker cannot).
//
// GET /eval-api/runs              → runs from logs/runs.jsonl (newest first) + grades
// PUT /eval-api/grades/:runId     → save the grading of one run to logs/grades.json
//
// logs/runs.jsonl is only read here. saveRuns.mjs is its only writer.
import { existsSync } from "node:fs";
import { readFile, rename, writeFile } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import { resolve } from "node:path";
import type { Plugin } from "vite";

import {
  type Grade,
  GRADE_LIMITS,
  type Mark,
  type RunsResponse,
  type RunView,
} from "../src/eval/types.ts";

const BASE = "/eval-api";
const RUN_ID = /^[0-9a-f]{8}$/;
const MARKS: (Mark | null)[] = ["o", "x", "-", null];
const MAX_BODY_BYTES = 100_000;
const MAX_TAGS = GRADE_LIMITS.tags;
const MAX_TAG_LENGTH = GRADE_LIMITS.tagLength;
const MAX_THOUGHTS_LENGTH = GRADE_LIMITS.thoughtsLength;

type Grades = Record<string, Grade>;

// the raw run log is loose JSON whose shape changed over time, so read it defensively
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type RawRun = any;

/** some older runs saved the error as a JSON string: {"error": "...", "details": "..."} */
function readableError(error: string) {
  try {
    const parsed = JSON.parse(error);
    if (typeof parsed?.error === "string")
      return [parsed.error, parsed.details].filter(Boolean).join(": ");
  } catch {
    // plain text, keep it as it is
  }
  return error;
}

export function toRunView(raw: RawRun): RunView {
  const calls: RawRun[] = Array.isArray(raw.claudeCalls) ? raw.claudeCalls : [];
  const sum = (key: string) =>
    calls.reduce((total, call) => total + (Number(call?.[key]) || 0), 0);
  const output = raw.claudeOutput ?? {};
  const outputError =
    typeof output.error === "string"
      ? [output.error, output.details].filter(Boolean).join(": ")
      : null;

  return {
    id: String(raw.id),
    startedAt: String(raw.startedAt),
    inputMovies: Array.isArray(raw.movies)
      ? raw.movies.map((movie: RawRun) => ({
          title: String(movie.title),
          year: typeof movie.year === "number" ? movie.year : null,
        }))
      : [],
    inputText: typeof raw.input?.text === "string" ? raw.input.text : null,
    expectation: raw.input?.expectation?.trim() || null,
    cards: Array.isArray(raw.cards)
      ? raw.cards.map((card: RawRun) => ({
          id: Number(card.id) || 0,
          title: String(card.title),
          year: Number(card.year) || 0,
          posterPath: card.posterPath ?? null,
        }))
      : [],
    introText: typeof output.introText === "string" ? output.introText : null,
    model: String(raw.config?.model ?? ""),
    durationMs: Number(raw.durationMs) || 0,
    inputTokens: sum("inputTokens"),
    outputTokens: sum("outputTokens"),
    error:
      typeof raw.error === "string" ? readableError(raw.error) : outputError,
  };
}

async function readRuns(file: string) {
  if (!existsSync(file)) return { runs: [], skippedLines: 0 };

  const runs: RunView[] = [];
  let skippedLines = 0;
  for (const line of (await readFile(file, "utf8")).split("\n")) {
    if (!line.trim()) continue;
    try {
      const run = toRunView(JSON.parse(line));
      if (RUN_ID.test(run.id)) runs.push(run);
      else skippedLines++;
    } catch {
      skippedLines++;
    }
  }
  runs.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  return { runs, skippedLines };
}

async function readGrades(file: string): Promise<Grades> {
  if (!existsSync(file)) return {};
  return JSON.parse(await readFile(file, "utf8"));
}

/** returns the cleaned grade, or an error message */
function parseGrade(body: unknown, cardCount: number): Grade | string {
  if (typeof body !== "object" || body === null)
    return "body must be an object";
  const { marks, thoughts, tags } = body as Record<string, unknown>;

  if (!Array.isArray(marks) || marks.length !== cardCount)
    return `marks must be an array of ${cardCount}`;
  if (!marks.every((mark) => MARKS.includes(mark)))
    return 'each mark must be "o", "x", "-" or null';
  if (typeof thoughts !== "string" || thoughts.length > MAX_THOUGHTS_LENGTH)
    return `thoughts must be a string of up to ${MAX_THOUGHTS_LENGTH} characters`;
  if (!Array.isArray(tags) || !tags.every((tag) => typeof tag === "string"))
    return "tags must be an array of strings";

  const cleanTags = [...new Set(tags.map((tag: string) => tag.trim()))].filter(
    Boolean
  );
  if (cleanTags.length > MAX_TAGS) return `up to ${MAX_TAGS} tags`;
  if (cleanTags.some((tag) => tag.length > MAX_TAG_LENGTH))
    return `each tag can be up to ${MAX_TAG_LENGTH} characters`;

  return { marks, thoughts, tags: cleanTags };
}

function readBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolveBody, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error("body too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        resolveBody(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(new Error("body is not JSON"));
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res: ServerResponse, status: number, data: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(data));
}

export function evalApiPlugin(): Plugin {
  let runsFile = "";
  let gradesFile = "";
  // one write at a time, so two quick saves cannot overwrite each other
  let writeQueue: Promise<unknown> = Promise.resolve();

  const saveGrade = (runId: string, grade: Grade) => {
    const task = writeQueue.then(async () => {
      const grades = await readGrades(gradesFile);
      grades[runId] = { ...grade, updatedAt: new Date().toISOString() };
      // write a temp file first, then swap it in, so a crash never leaves half a file
      const temp = `${gradesFile}.tmp`;
      await writeFile(temp, `${JSON.stringify(grades, null, 2)}\n`);
      await rename(temp, gradesFile);
      return grades[runId];
    });
    writeQueue = task.catch(() => {});
    return task;
  };

  return {
    name: "eval-api",
    apply: "serve",
    configResolved(config) {
      runsFile = resolve(config.root, "logs/runs.jsonl");
      gradesFile = resolve(config.root, "logs/grades.json");
    },
    configureServer(server) {
      server.middlewares.use(BASE, async (req, res) => {
        const url = new URL(req.url ?? "/", "http://localhost");
        try {
          if (req.method === "GET" && url.pathname === "/runs") {
            const { runs, skippedLines } = await readRuns(runsFile);
            const grades = await readGrades(gradesFile);
            const data: RunsResponse = { runs, grades, skippedLines };
            sendJson(res, 200, data);
            return;
          }

          const match = url.pathname.match(/^\/grades\/([^/]+)$/);
          if (req.method === "PUT" && match) {
            const runId = match[1];
            if (!RUN_ID.test(runId)) {
              sendJson(res, 400, { error: "invalid run ID" });
              return;
            }
            const { runs } = await readRuns(runsFile);
            const run = runs.find((r) => r.id === runId);
            if (!run) {
              sendJson(res, 404, { error: `run ${runId} not found` });
              return;
            }
            let body: unknown;
            try {
              body = await readBody(req);
            } catch (err) {
              sendJson(res, 400, { error: (err as Error).message });
              return;
            }
            const grade = parseGrade(body, run.cards.length);
            if (typeof grade === "string") {
              sendJson(res, 400, { error: grade });
              return;
            }
            sendJson(res, 200, await saveGrade(runId, grade));
            return;
          }

          sendJson(res, 404, { error: "not found" });
        } catch (err) {
          server.config.logger.error(`[eval-api] ${String(err)}`);
          sendJson(res, 500, { error: String(err) });
        }
      });
    },
  };
}
