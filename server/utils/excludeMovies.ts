import type { ExcludedMovie, Recommendation } from "../types";

/**
 * remove the movies the user selected, and the second one of the same movie
 */
export function excludeMovies(
  cards: Recommendation[],
  selectedIds: number[]
): { cards: Recommendation[]; excluded: ExcludedMovie[] } {
  const kept: Recommendation[] = [];
  const excluded: ExcludedMovie[] = [];

  for (const card of cards) {
    const { id, title } = card;

    if (selectedIds.includes(id)) {
      excluded.push({ id, title, reason: "selected" });
      continue;
    }

    // id 0 = not found on TMDB, so compare the titles too
    const isDuplicate = kept.some(
      (keptCard) => keptCard.id === id && (id !== 0 || keptCard.title === title)
    );
    if (isDuplicate) {
      excluded.push({ id, title, reason: "duplicate" });
      continue;
    }

    kept.push(card);
  }

  return { cards: kept, excluded };
}
