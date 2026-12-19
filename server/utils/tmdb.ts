import type {
  MovieDetails,
  MovieDetailsResult,
  SearchMovies,
  TmdbMovieDetails,
} from "../types";
import { getGenreNames } from "./genres";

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
  token: string,
  year?: number
): Promise<SearchMovies> {
  const yearParam = year ? `&primary_release_year=${year}` : ``;
  const url = `${baseURL}/search/movie?include_adult=false&language=en-US&page=1&query=${encodeURIComponent(query)}${yearParam}`;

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

    const json = await res.json();
    const tempData = json.results;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    response = tempData.map((r: any) => ({
      id: r.id,
      title: r.title,
      year: r.release_date ? new Date(r.release_date).getFullYear() : 0,
      posterPath: r.poster_path,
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

    const json = await res.json();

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

    const json = await res.json();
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
