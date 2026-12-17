import type { Movie, Recommendation } from "@/types/types";

const API_BASE_URL = "http://localhost:8787";

export const searchMovies = async (
  query: string,
  signal: AbortSignal
): Promise<Movie[]> => {
  const response = await fetch(
    `${API_BASE_URL}/api/movies?query=${encodeURIComponent(query)}`,
    { signal }
  );
  if (!response.ok) {
    throw new Error(`Movie search failed with ${response.status}`);
  }

  const data = await response.json();
  return data.movies;
};

export const getChat = async (
  movieIds: number[],
  browserLang: string,
  expectation: string
): Promise<{ recommendations: Recommendation[]; introText: string }> => {
  const response = await fetch(`${API_BASE_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ movieIds, browserLang, expectation }),
  });

  const data = await response.json();

  return {
    recommendations: data.recommendations || [],
    introText: data.introText,
  };
};
