// The rules of the automatic check. No network and no files in here, so that
// the rules can be tested with made-up runs.
import {
  RECOMMEND_MAX_NUM,
  RECOMMEND_MIN_NUM,
} from "../server/tools/recommendations.ts";
import type {
  AIRecommendation,
  MovieNames,
  Recommendation,
  RunLog,
} from "../server/types/index.ts";
import { compareMovie, normalizeTitle } from "../server/utils/compareMovie.ts";

export type ProblemType =
  | "failed"
  | "count"
  | "notFound"
  | "notLoaded"
  | "different"
  | "unsure"
  | "duplicate"
  | "selected";

export interface Problem {
  type: ProblemType;
  detail: string;
}

/** every movie Claude named in the run, also those of the second call */
function getRecommendations(run: RunLog): AIRecommendation[] {
  return run.claudeCalls.flatMap((call) =>
    call.content.flatMap((block) => {
      if (block.type !== "tool_use") return [];
      const input = block.input as { recommendations?: AIRecommendation[] };
      return input.recommendations ?? [];
    })
  );
}

function checkMatch(
  claude: AIRecommendation,
  card: Recommendation,
  names: MovieNames | null | undefined
): Problem | null {
  const answer = `${claude.title} (${claude.year})`;
  // id 0 = not found on TMDb
  if (card.id === 0) return { type: "notFound", detail: answer };
  if (!names) {
    return { type: "notLoaded", detail: `${answer} → ID ${card.id}` };
  }

  const match = compareMovie(claude, names);
  if (match === "same") return null;
  return {
    type: match,
    detail: `${answer} → ${card.title} (${names.years.join(" / ")})`,
  };
}

function isSelected(card: Recommendation, run: RunLog): boolean {
  if (card.id !== 0) return run.input.movieIds.includes(card.id);
  return run.movies.some(
    (movie) => normalizeTitle(movie.title) === normalizeTitle(card.title)
  );
}

/**
 * find everything that is wrong in one run
 * names: TMDb ID → the titles and years of that movie. null = could not load it
 */
export function checkRun(
  run: RunLog,
  names: Map<number, MovieNames | null>
): Problem[] {
  // no cards to look at, and the count would only repeat the error
  if (run.error) return [{ type: "failed", detail: run.error }];

  const cards = run.cards ?? [];
  const recommendations = getRecommendations(run);
  const problems: Problem[] = [];

  if (cards.length < RECOMMEND_MIN_NUM || cards.length > RECOMMEND_MAX_NUM) {
    problems.push({
      type: "count",
      detail: `${cards.length} movies, not ${RECOMMEND_MIN_NUM} - ${RECOMMEND_MAX_NUM}`,
    });
  }

  const seen = new Set<number | string>();
  for (const card of cards) {
    // the order can differ, because excluded movies have no card.
    // `reason` is copied to the card as it is, so it links the two
    const claude = recommendations.find((rec) => rec.reason === card.reason);
    if (!claude) throw new Error(`Run ${run.id}: no answer for ${card.title}`);

    const mismatch = checkMatch(claude, card, names.get(card.id));
    if (mismatch) problems.push(mismatch);

    if (isSelected(card, run)) {
      problems.push({ type: "selected", detail: card.title });
    }

    const key = card.id || normalizeTitle(card.title);
    if (seen.has(key)) problems.push({ type: "duplicate", detail: card.title });
    seen.add(key);
  }

  return problems;
}
