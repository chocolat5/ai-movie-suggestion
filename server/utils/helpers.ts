import type {
  AIRecommendation,
  Recommendation,
  SearchLog,
} from "../types/types";
import { getTrailer, searchMovies } from "./tmdb";

export async function enrichRecommendations(
  recommendations: AIRecommendation[],
  tmdbToken: string
): Promise<{ cards: Recommendation[]; searches: SearchLog[] }> {
  const searches: SearchLog[] = [];
  const cards = await Promise.all(
    recommendations.map(async (rec) => {
      // Search without year for better results
      const { ok, movies: tmdbResults } = await searchMovies(
        rec.title,
        tmdbToken
      );
      searches.push({
        phase: "enrich",
        query: rec.title,
        ok,
        count: tmdbResults.length,
      });

      // Find the result with closest year match
      let tmdbData = tmdbResults[0];
      if (tmdbResults.length > 1) {
        // Try to find exact or close year match
        const closeMatch = tmdbResults.find((movie) => {
          return Math.abs(movie.year - rec.year) <= 1; // ±1 year tolerance
        });
        if (closeMatch) {
          tmdbData = closeMatch;
        }
      }

      const trailerKey = tmdbData
        ? await getTrailer(tmdbData.id, tmdbToken)
        : "";

      if (tmdbData) {
        return {
          id: tmdbData.id,
          title: tmdbData.title,
          year: rec.year,
          posterPath: tmdbData.posterPath,
          genres: tmdbData.genres,
          reason: rec.reason,
          trailerKey,
          matchPercentage: rec.matchPercentage,
        };
      }

      // Fallback if TMDB search fails
      return {
        id: 0,
        title: rec.title,
        year: rec.year,
        posterPath: "",
        genres: [],
        reason: rec.reason,
        trailerKey: "",
        matchPercentage: rec.matchPercentage,
      };
    })
  );

  return { cards, searches };
}
