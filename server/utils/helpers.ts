import type { AIRecommendation, Recommendation, SearchLog } from "../types";
import { getTrailer, searchMovies } from "./tmdb";

export async function enrichRecommendations(
  recommendations: AIRecommendation[],
  tmdbToken: string
): Promise<{ cards: Recommendation[]; searches: SearchLog[] }> {
  const enriched = await Promise.all(
    recommendations.map(async (rec) => {
      // Search without year for better results
      const tmdbResults = await searchMovies(rec.title, tmdbToken);
      const movies = tmdbResults.movies;

      const search: SearchLog = {
        phase: "enrich",
        query: rec.title,
        ok: tmdbResults.ok,
        count: movies.length,
      };

      // Find the result with closest year match
      let tmdbData = movies[0];
      if (movies.length > 1) {
        // Try to find exact or close year match
        const closeMatch = movies.find((movie) => {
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
          card: {
            id: tmdbData.id,
            title: tmdbData.title,
            year: rec.year,
            posterPath: tmdbData.posterPath,
            genres: tmdbData.genres,
            reason: rec.reason,
            trailerKey,
            matchPercentage: rec.matchPercentage,
          },
          search,
        };
      }

      // Fallback if TMDB search fails
      return {
        card: {
          id: 0,
          title: rec.title,
          year: rec.year,
          posterPath: "",
          genres: [],
          reason: rec.reason,
          trailerKey: "",
          matchPercentage: rec.matchPercentage,
        },
        search,
      };
    })
  );

  const cards = enriched.map((enrich) => enrich.card);
  const searches = enriched.map((enrich) => enrich.search);

  return { cards, searches };
}
