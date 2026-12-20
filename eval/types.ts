// Shared by the run viewer (eval/) and its dev-only API (apiPlugin.ts).

export interface RunMovie {
  id: number;
  title: string;
  year: number;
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
  error: string | null;
}

/** a line in logs/runs.jsonl that could not be read */
export interface BrokenLine {
  lineNumber: number;
  error: string;
}

export interface RunsResponse {
  /** newest first */
  runs: RunView[];
  brokenLines: BrokenLine[];
}
