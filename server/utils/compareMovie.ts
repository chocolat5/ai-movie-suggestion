import type { AIRecommendation, MovieMatch, MovieNames } from "../types";

/**
 * make titles that differ only in symbols, accents or upper case the same:
 * "Crazy, Stupid, Love." → "crazy stupid love"
 */
export function normalizeTitle(title: string): string {
  const normalized = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "") // accents: é → e
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

  // a title of symbols only would be "", the same as every other one
  return normalized || title;
}

/**
 * is the movie on TMDb the one that Claude named?
 */
export function compareMovie(
  claude: Pick<AIRecommendation, "title" | "year">,
  tmdb: MovieNames
): MovieMatch {
  const yearMatch = tmdb.years.some((year) => year === claude.year);
  const titleMatch = tmdb.titles.some(
    (title) => normalizeTitle(title) === normalizeTitle(claude.title)
  );

  if (yearMatch && titleMatch) {
    return "same";
  }
  if (yearMatch || titleMatch) {
    return "unsure";
  }
  return "different";
}
