const baseUrl = `http://localhost:8787`;

import type { Movie, Recommendation } from "@/types";

export const getChat = async (
  movieIds: number[],
  expectation: string,
  browserLang: string
): Promise<{ recommendations: Recommendation[]; introText: string }> => {
  const response = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ movieIds, expectation, browserLang }),
  });

  if (!response.ok) {
    throw new Error(`Recommendation failed: ${response.status}`);
  }

  const data = await response.json();

  return {
    recommendations: data.recommendations || [],
    introText: data.introText,
  };
};

export const searchMovies = async (query: string): Promise<Movie[]> => {
  const response = await fetch(
    `${baseUrl}/api/movies?query=${encodeURIComponent(query)}`
  );

  if (!response.ok) {
    throw new Error(`Movie search failed: ${response.status}`);
  }

  const data = await response.json();

  return data.movies;
};
