import { useEffect, useState } from "react";

import { css } from "@emotion/react";
import styled from "@emotion/styled";
import type { KeyboardEvent } from "react";

import type { Movie } from "@/types";
import { searchMovies } from "@/utils/api";
import { getMovieLabel } from "@/utils/movie";

interface MoviePickerProps {
  onSelect: (movie: Movie) => void;
  disabled?: boolean;
}

const SEARCH_DELAY_MS = 300;
const LISTBOX_ID = "movie-candidates";

const StyledPicker = styled.div`
  position: relative;
`;

const StyledInput = styled.input`
  width: 100%;

  &::placeholder {
    color: var(--c-text-light);
  }

  &:disabled {
    background-color: var(--c-bg-alt);
    opacity: 0.5;
  }
`;

const StyledCandidateList = styled.ul`
  position: absolute;
  top: calc(100% + var(--sp-sm));
  right: 0;
  left: 0;
  z-index: var(--z-dropdown);
  max-height: 360px;
  border-radius: var(--radius-lg);
  background-color: var(--c-bg-alt);
  box-shadow: var(--shadow-lg);
  overflow-y: auto;
`;

const StyledCandidate = styled.li`
  display: flex;
  align-items: center;
  gap: var(--sp-md);
  padding: var(--sp-sm) var(--sp-md);
  cursor: pointer;

  &[aria-selected="true"] {
    background-color: var(--c-bg);
  }
`;

const posterStyle = css`
  flex-shrink: 0;
  width: 60px;
  border-radius: var(--radius-sm);
  background-color: var(--c-bg-secondary);
  aspect-ratio: 2/3;
`;

const StyledPoster = styled.img`
  ${posterStyle}
  object-fit: cover;
`;

const StyledPosterBlank = styled.div`
  ${posterStyle}
`;

const StyledMessage = styled.p<{ isError: boolean }>`
  margin: var(--sp-sm) 0 0;
  color: ${({ isError }) => (isError ? "var(--c-error)" : "var(--c-text-sub)")};
  font-size: var(--fs-sm);
`;

function getOptionId(movie: Movie) {
  return `${LISTBOX_ID}-${movie.id}`;
}

export function MoviePicker({ onSelect, disabled }: MoviePickerProps) {
  const [query, setQuery] = useState("");
  const [candidates, setCandidates] = useState<Movie[]>([]);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isFocused, setIsFocused] = useState(false);

  const isOpen = isFocused && candidates.length > 0;
  // the list can get shorter after a new search
  const active = candidates[activeIndex] ?? candidates[0];

  useEffect(() => {
    const timer = setTimeout(() => {
      searchMovies(query)
        .then((movies) => {
          setCandidates(movies);
          setIsError(false);

          if (query && movies.length === 0) {
            setMessage("No movies found.");
          } else {
            setMessage("");
          }
        })
        .catch(() => {
          setCandidates([]);
          setIsError(true);
          setMessage("Could not search movies. Please try again.");
        });
    }, SEARCH_DELAY_MS);

    return () => {
      clearTimeout(timer);
    };
  }, [query]);

  function handleInput(value: string) {
    setQuery(value);
    setActiveIndex(0);
  }

  function handleSelect(movie: Movie) {
    onSelect(movie);
    handleInput("");
    setCandidates([]);
  }

  function highlightCandidate(index: number) {
    setActiveIndex(index);
    document
      .getElementById(getOptionId(candidates[index]))
      ?.scrollIntoView({ block: "nearest" });
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    // Enter also confirms Japanese input, so ignore keys during conversion
    // Safari sends that Enter with isComposing: false, but with keyCode 229
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;

    // Enter must not submit the form
    if (e.key === "Enter") e.preventDefault();
    if (!isOpen) return;

    const index = candidates.indexOf(active);
    if (e.key === "Enter") handleSelect(active);
    if (e.key === "Escape") setCandidates([]);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      highlightCandidate((index + 1) % candidates.length);
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      highlightCandidate((index - 1 + candidates.length) % candidates.length);
    }
  }

  return (
    <StyledPicker>
      <StyledInput
        type="text"
        role="combobox"
        aria-label="Search movies"
        aria-autocomplete="list"
        aria-expanded={isOpen}
        aria-controls={LISTBOX_ID}
        aria-activedescendant={isOpen ? getOptionId(active) : undefined}
        autoComplete="off"
        placeholder="e.g., Interstellar, Kokuho"
        value={query}
        disabled={disabled}
        onChange={(e) => handleInput(e.target.value)}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        onKeyDown={handleKeyDown}
      />
      {isOpen && (
        <StyledCandidateList
          id={LISTBOX_ID}
          role="listbox"
          // keep the focus on the input, so the list stays open for the click
          onMouseDown={(e) => e.preventDefault()}
        >
          {candidates.map((movie, index) => (
            <StyledCandidate
              key={movie.id}
              id={getOptionId(movie)}
              role="option"
              aria-selected={movie === active}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => handleSelect(movie)}
            >
              {movie.posterPath ? (
                <StyledPoster
                  src={`https://image.tmdb.org/t/p/w92${movie.posterPath}`}
                  alt=""
                />
              ) : (
                <StyledPosterBlank />
              )}
              {getMovieLabel(movie)}
            </StyledCandidate>
          ))}
        </StyledCandidateList>
      )}
      {message && (
        <StyledMessage role="status" isError={isError}>
          {message}
        </StyledMessage>
      )}
    </StyledPicker>
  );
}
