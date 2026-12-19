import type { SearchMovies } from "../types";
import { getGenreNames } from "./genres";

const baseURL = "https://api.themoviedb.org/3";
const options = {
  method: "GET",
  headers: {
    accept: "application/json",
  },
};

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
