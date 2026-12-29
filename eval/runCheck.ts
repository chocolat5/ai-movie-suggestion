// Checks a saved result of the eval set, and prints the problems by type.
// It asks TMDb for the titles and years, but it does not call Claude.
import { readFileSync } from "node:fs";

import type { MovieNames, RunLog } from "../server/types/index.ts";
import { getMovieNames } from "../server/utils/tmdb.ts";
import { checkRun, type ProblemType } from "./checkRun.ts";

const TMDB_BATCH_SIZE = 20;

const LABELS: Record<ProblemType, string> = {
  failed: "Failed run",
  count: "Wrong number of movies",
  notFound: "Not found on TMDb",
  different: "Different movie (title and year do not match)",
  unsure: "Look at it yourself (only the title or the year matches)",
  selected: "Movie the user selected",
  duplicate: "Same movie twice",
  notLoaded: "Not checked, because TMDb did not answer",
};

async function fetchNames(
  ids: number[],
  token: string
): Promise<Map<number, MovieNames | null>> {
  const names = new Map<number, MovieNames | null>();
  for (let i = 0; i < ids.length; i += TMDB_BATCH_SIZE) {
    await Promise.all(
      ids
        .slice(i, i + TMDB_BATCH_SIZE)
        .map(async (id) => names.set(id, await getMovieNames(id, token)))
    );
  }
  return names;
}

const runsFile = process.argv[2];
const token = process.env.TMDB_ACCESS_TOKEN;
if (!runsFile) throw new Error("Give the path of a runs file in logs/eval/");
if (!token) throw new Error("TMDB_ACCESS_TOKEN is not set");

const runs: RunLog[] = readFileSync(runsFile, "utf8")
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line));

const cards = runs.flatMap((run) => run.cards ?? []);
// id 0 = not found on TMDb
const ids = new Set(cards.map((card) => card.id).filter((id) => id !== 0));
const names = await fetchNames([...ids], token);

const problems = runs.flatMap((run) =>
  checkRun(run, names).map((problem) => ({
    ...problem,
    caseId: run.input.caseId ?? run.id,
  }))
);

console.log(`${runsFile}: ${runs.length} questions, ${cards.length} movies`);
for (const [type, label] of Object.entries(LABELS)) {
  const found = problems.filter((problem) => problem.type === type);
  console.log(`\n${label}: ${found.length}`);
  for (const { caseId, detail } of found) console.log(`  ${caseId}: ${detail}`);
}
