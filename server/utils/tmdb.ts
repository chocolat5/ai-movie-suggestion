import type {
  MovieDetails,
  MovieDetailsResult,
  MovieNames,
  SearchMovies,
  TmdbMovieDetails,
  TmdbMovieNames,
  TmdbSearchResponse,
  TmdbVideosResponse,
} from "../types";
import { getGenreNames } from "./genres.ts";

const baseURL = "https://api.themoviedb.org/3";
const options = {
  method: "GET",
  headers: {
    accept: "application/json",
  },
};

const MAX_CAST = 5;
const MAX_PREMIERES = 10;
const RELEASE_TYPE_PREMIERE = 1;

export async function searchMovies(
  query: string,
  token: string
): Promise<SearchMovies> {
  const url = `${baseURL}/search/movie?include_adult=false&language=en-US&page=1&query=${encodeURIComponent(query)}`;

  let response = [];
  try {
    const res = await fetch(url, {
      ...options,
      headers: {
        ...options.headers,
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      throw new Error("Internal Error");
    }

    const json = (await res.json()) as TmdbSearchResponse;

    response = json.results.map((r) => ({
      id: r.id,
      title: r.title,
      year: r.release_date ? new Date(r.release_date).getFullYear() : 0,
      posterPath: r.poster_path ?? "",
      originalLanguage: r.original_language,
      genres: getGenreNames(r.genre_ids),
    }));

    return { ok: res.ok, movies: response };
  } catch (err) {
    console.error(err);
    return { ok: false, movies: [] };
  }
}

export async function getMovieDetails(
  id: number,
  token: string
): Promise<MovieDetailsResult> {
  const url = `${baseURL}/movie/${id}?language=en-US&append_to_response=keywords,credits,release_dates`;

  try {
    const res = await fetch(url, {
      ...options,
      headers: {
        ...options.headers,
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      throw new Error("Internal Error");
    }

    const json = (await res.json()) as TmdbMovieDetails;

    return { ok: res.ok, detail: toMovieDetails(json) };
  } catch (err) {
    console.error(err);
    return { ok: false, detail: null };
  }
}

/**
 * pick only the fields we give to Claude from the TMDB response
 */
function toMovieDetails(json: TmdbMovieDetails): MovieDetails {
  const premieres = json.release_dates.results
    .flatMap((country) => country.release_dates)
    .filter((release) => release.type === RELEASE_TYPE_PREMIERE)
    .map((release) => release.note)
    .filter(Boolean);

  return {
    id: json.id,
    title: json.title,
    originalTitle: json.original_title,
    year: json.release_date ? new Date(json.release_date).getFullYear() : 0,
    originalLanguage: json.original_language,
    genres: json.genres.map((genre) => genre.name),
    overview: json.overview,
    keywords: json.keywords.keywords.map((keyword) => keyword.name),
    directors: json.credits.crew
      .filter((member) => member.job === "Director")
      .map((member) => member.name),
    cast: json.credits.cast.slice(0, MAX_CAST).map((member) => member.name),
    voteAverage: json.vote_average,
    voteCount: json.vote_count,
    // the same festival can be listed for several countries
    premieres: [...new Set(premieres)].slice(0, MAX_PREMIERES),
  };
}

/**
 * only for compareMovie. Not part of getMovieDetails, because everything in
 * there is given to Claude
 * null = TMDB could not return this movie
 */
export async function getMovieNames(
  id: number,
  token: string
): Promise<MovieNames | null> {
  const url = `${baseURL}/movie/${id}?language=en-US&append_to_response=alternative_titles,release_dates`;

  try {
    const res = await fetch(url, {
      ...options,
      headers: {
        ...options.headers,
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      throw new Error("Internal Error");
    }

    return toMovieNames((await res.json()) as TmdbMovieNames);
  } catch (err) {
    console.error(err);
    return null;
  }
}

function toMovieNames(json: TmdbMovieNames): MovieNames {
  // release_date leaves out festivals, so look for the first date of any kind
  const [firstDate] = json.release_dates.results
    .flatMap((country) => country.release_dates)
    .map((release) => release.release_date)
    .sort();
  const years = [json.release_date, firstDate]
    .filter(Boolean)
    .map((date) => new Date(date).getUTCFullYear());

  return {
    titles: [
      json.title,
      json.original_title,
      ...json.alternative_titles.titles.map((alternative) => alternative.title),
    ],
    years: [...new Set(years)],
  };
}

export async function getTrailer(id: number, token: string): Promise<string> {
  const url = `${baseURL}/movie/${id}/videos`;

  try {
    const res = await fetch(url, {
      ...options,
      headers: {
        ...options.headers,
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      throw new Error("Internal Error");
    }

    const json = (await res.json()) as TmdbVideosResponse;

    const trailer = json.results.find(
      (v) => v.site === "YouTube" && v.type === "Trailer" && v.official === true
    );

    return trailer?.key || "";
  } catch (err) {
    console.error(err);
    return "";
  }
}
