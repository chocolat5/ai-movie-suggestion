import { useEffect, useState } from "react";

import type { Movie } from "@/types";
import { searchMovies } from "@/utils/api";

interface MoviePickerProps {
  onSelect: (movie: Movie) => void;
  disabled?: boolean;
}

const SEARCH_DELAY_MS = 300;

export function MoviePicker({ onSelect, disabled }: MoviePickerProps) {
  const [query, setQuery] = useState("");
  const [candidates, setCandidates] = useState<Movie[]>([]);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      searchMovies(query)
        .then((movies) => {
          setCandidates(movies);

          if (query && movies.length === 0) {
            setMessage("No movies found.");
          } else {
            setMessage("");
          }
        })
        .catch(() => {
          setCandidates([]);
          setMessage("Could not search movies. Please try again.");
        });
    }, SEARCH_DELAY_MS);

    return () => {
      clearTimeout(timer);
    };
  }, [query]);

  function handleSelect(movie: Movie) {
    onSelect(movie);
    setQuery("");
    setCandidates([]);
  }

  return (
    <div>
      <input
        type="text"
        aria-label="Search movies"
        value={query}
        disabled={disabled}
        onChange={(e) => setQuery(e.target.value)}
      />
      <ul>
        {candidates.map((movie) => (
          <li key={movie.id}>
            <button type="button" onClick={() => handleSelect(movie)}>
              {movie.title} ({movie.year})
            </button>
          </li>
        ))}
      </ul>
      {message && <p role="status">{message}</p>}
    </div>
  );
}
