import type { Movie } from "@/types";

// year is 0 when TMDB has no release date
export const getMovieLabel = (movie: Movie) =>
  movie.year ? `${movie.title} (${movie.year})` : movie.title;
