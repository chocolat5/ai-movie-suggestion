// Shared by the run viewer (eval/) and its dev-only API (apiPlugin.ts).

export interface RunMovie {
  title: string;
  year: number;
}

export interface EvalCaseMovie extends RunMovie {
  /** the TMDb ID. Only this is sent to the app, title and year are for people */
  id: number;
}

/** one question of the eval set (eval/cases.ts) */
export interface EvalCase {
  /** the ID of the run it came from, or any new unique name */
  id: string;
  /** 1 to 5 movies, as in the app */
  movies: EvalCaseMovie[];
  /** a recommended movie passes when it matches all of this */
  expectation: string;
}

export interface RunCard extends RunMovie {
  posterPath: string;
}

/**
 * the parts of one run in logs/runs.jsonl that the viewer shows
 * `reason` is left out on purpose: grading looks at the movie, not at the text
 */
export interface RunView {
  id: string;
  startedAt: string;
  /** the movies the user picked */
  movies: RunMovie[];
  /** runs made before this field existed do not have it */
  expectation?: string;
  /** empty when the run failed */
  cards: RunCard[];
  model: string;
  /** summed over all Claude calls of the run */
  inputTokens: number;
  outputTokens: number;
  durationMs: number;
  error: string | null;
}

/** a line in logs/runs.jsonl that could not be read */
export interface BrokenLine {
  lineNumber: number;
  error: string;
}

/** o = matches the expectation, x = does not, - = cannot judge */
export type Mark = "o" | "x" | "-";

/** the grading of one run, saved in logs/grades.json under the run ID */
export interface Grade {
  /** one per card, in the same order. null = not graded yet */
  marks: (Mark | null)[];
  note: string;
}

/** a file of runs that the viewer can open */
export interface RunFileInfo {
  /** the path inside logs/, like "eval/2026-12-28_153000-runs.jsonl" */
  name: string;
  runCount: number;
}

export interface RunsResponse {
  files: RunFileInfo[];
  /** newest first */
  runs: RunView[];
  brokenLines: BrokenLine[];
  /** run ID → grade. Runs without a grade are not in here */
  grades: Record<string, Grade>;
}
