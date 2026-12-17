// Shared by the run viewer (src/eval) and its dev-only API (scripts/evalApiPlugin.ts).

/** o = matches the expectation, x = does not, - = cannot judge */
export type Mark = "o" | "x" | "-";

/**
 * Yuri's grading of one run. Saved in logs/grades.json, keyed by run ID.
 * `marks` follows the order of the run's cards (runs never change, so the order is stable).
 * The pass rate is not saved: it is always calculated from `marks`.
 */
export interface Grade {
  marks: (Mark | null)[];
  thoughts: string;
  tags: string[];
  updatedAt?: string;
}

/** checked by the API; the screen uses the same numbers so it never sends what the API rejects */
export const GRADE_LIMITS = {
  tags: 20,
  tagLength: 40,
  thoughtsLength: 10_000,
};

export interface RunCard {
  id: number;
  title: string;
  year: number;
  posterPath: string | null;
}

/** the parts of a run in logs/runs.jsonl that the viewer shows */
export interface RunView {
  id: string;
  startedAt: string;
  /** the movies the user picked; older runs only have free text in `inputText` */
  inputMovies: { title: string; year: number | null }[];
  inputText: string | null;
  expectation: string | null;
  cards: RunCard[];
  introText: string | null;
  model: string;
  durationMs: number;
  inputTokens: number;
  outputTokens: number;
  error: string | null;
}

export interface RunsResponse {
  runs: RunView[];
  grades: Record<string, Grade>;
  /** lines in runs.jsonl that could not be read */
  skippedLines: number;
}
