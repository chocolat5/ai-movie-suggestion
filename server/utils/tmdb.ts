import type { Movie, MovieDetails, MovieSearchResult } from "../types/types";
import { getGenreNames } from "./genres";

const baseURL = "https://api.themoviedb.org/3";
const MAX_CAST = 5;
const RELEASE_TYPE_PREMIERE = 1;

// any: TMDB responses are untyped, and each caller picks the fields it needs
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function fetchTmdb(path: string, token: string): Promise<any> {
  const res = await fetch(`${baseURL}${path}`, {
    headers: {
      accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    throw new Error(`TMDB responded with ${res.status}`);
  }

  return res.json();
}

function getYear(releaseDate?: string) {
  return releaseDate ? new Date(releaseDate).getFullYear() : 0;
}

export async function searchMovies(
  query: string,
  token: string
): Promise<MovieSearchResult> {
  try {
    const json = await fetchTmdb(
      `/search/movie?include_adult=false&language=en-US&page=1&query=${encodeURIComponent(query)}`,
      token
    );

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const movies: Movie[] = json.results.map((r: any) => ({
      id: r.id,
      title: r.title,
      originalTitle: r.original_title,
      year: getYear(r.release_date),
      posterPath: r.poster_path,
      originalLanguage: r.original_language,
      genres: getGenreNames(r.genre_ids),
    }));
    return { ok: true, movies };
  } catch (err) {
    console.error(err);
    return { ok: false, movies: [] };
  }
}

export async function getMovieDetails(
  id: number,
  token: string
): Promise<MovieDetails> {
  const json = await fetchTmdb(
    `/movie/${id}?language=en-US&append_to_response=keywords,credits,release_dates`,
    token
  );

  /* eslint-disable @typescript-eslint/no-explicit-any */
  const premieres: string[] = json.release_dates.results
    .flatMap((country: any) => country.release_dates)
    .filter((release: any) => release.type === RELEASE_TYPE_PREMIERE)
    .map((release: any) => release.note)
    .filter(Boolean);

  return {
    id: json.id,
    title: json.title,
    originalTitle: json.original_title,
    year: getYear(json.release_date),
    originalLanguage: json.original_language,
    genres: json.genres.map((genre: any) => genre.name),
    overview: json.overview,
    keywords: json.keywords.keywords.map((keyword: any) => keyword.name),
    directors: json.credits.crew
      .filter((member: any) => member.job === "Director")
      .map((member: any) => member.name),
    cast: json.credits.cast
      .slice(0, MAX_CAST)
      .map((member: any) => member.name),
    voteAverage: json.vote_average,
    voteCount: json.vote_count,
    premieres: [...new Set(premieres)],
  };
  /* eslint-enable @typescript-eslint/no-explicit-any */
}

export async function getTrailer(id: number, token: string): Promise<string> {
  try {
    const json = await fetchTmdb(`/movie/${id}/videos`, token);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const videos = json.results as any[];

    const trailer = videos.find(
      (v) => v.site === "YouTube" && v.type === "Trailer" && v.official === true
    );

    return trailer?.key || "";
  } catch (err) {
    console.error(err);
    return "";
  }
}
