import { useRef, useState } from "react";

import styled from "@emotion/styled";
import type { KeyboardEvent } from "react";

import type { Movie } from "@/types/types";
import { searchMovies } from "@/utils/api";

// keep in sync with MAX_MOVIES in server/index.ts
const MAX_MOVIES = 5;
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

const StyledSelectedList = styled.ul`
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-sm);
  margin: 0 0 var(--sp-md);
`;

const StyledSelectedItem = styled.li`
  display: flex;
  align-items: center;
  gap: var(--sp-sm);
  padding: var(--sp-xs) var(--sp-md);
  border-radius: var(--radius-2xl);
  background-color: var(--c-bg);
  font-size: var(--fs-sm);
`;

const StyledRemoveButton = styled.button`
  padding: 0;
  background: none;
  color: var(--c-text-sub);
  font-size: var(--fs-base);
  line-height: var(--lh-none);
  cursor: pointer;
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

const StyledPoster = styled.img`
  flex-shrink: 0;
  width: 40px;
  height: 60px;
  border-radius: var(--radius-base);
  background-color: var(--c-bg-secondary);
  object-fit: cover;
`;

const StyledPosterBlank = styled.div`
  flex-shrink: 0;
  width: 40px;
  height: 60px;
  border-radius: var(--radius-base);
  background-color: var(--c-bg-secondary);
`;

const StyledOriginalTitle = styled.span`
  display: block;
  color: var(--c-text-sub);
  font-size: var(--fs-sm);
`;

const StyledMessage = styled.p`
  margin: var(--sp-sm) 0 0;
  color: var(--c-text-sub);
  font-size: var(--fs-sm);
`;

interface MoviePickerProps {
  selectedMovies: Movie[];
  onChange: (movies: Movie[]) => void;
  disabled?: boolean;
}

function getLabel(movie: Movie) {
  return movie.year ? `${movie.title} (${movie.year})` : movie.title;
}

export function MoviePicker({
  selectedMovies,
  onChange,
  disabled,
}: MoviePickerProps) {
  const [query, setQuery] = useState("");
  const [candidates, setCandidates] = useState<Movie[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [message, setMessage] = useState("");
  const timerRef = useRef<number | undefined>(undefined);
  const abortRef = useRef<AbortController | null>(null);

  const isFull = selectedMovies.length >= MAX_MOVIES;
  const isOpen = candidates.length > 0;

  function cancelSearch() {
    window.clearTimeout(timerRef.current);
    abortRef.current?.abort();
  }

  async function search(value: string) {
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const movies = await searchMovies(value, controller.signal);
      const selectedIds = selectedMovies.map((movie) => movie.id);
      setCandidates(movies.filter((movie) => !selectedIds.includes(movie.id)));
      setActiveIndex(0);
      setMessage(movies.length === 0 ? "No movies found." : "");
    } catch {
      if (controller.signal.aborted) return;
      setCandidates([]);
      setMessage("Could not search movies. Please try again.");
    }
  }

  function handleInput(value: string) {
    setQuery(value);
    setMessage("");
    cancelSearch();

    if (!value.trim()) {
      setCandidates([]);
      return;
    }
    timerRef.current = window.setTimeout(
      () => search(value.trim()),
      SEARCH_DELAY_MS
    );
  }

  function handleSelect(movie: Movie) {
    cancelSearch();
    onChange([...selectedMovies, movie]);
    setQuery("");
    setCandidates([]);
  }

  function handleRemove(id: number) {
    onChange(selectedMovies.filter((movie) => movie.id !== id));
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    // Enter also confirms Japanese input, so ignore keys during conversion
    if (e.nativeEvent.isComposing) return;

    if (e.key === "Enter") {
      e.preventDefault();
      if (isOpen) handleSelect(candidates[activeIndex]);
      return;
    }
    if (!isOpen) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((activeIndex + 1) % candidates.length);
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((activeIndex - 1 + candidates.length) % candidates.length);
    }
    if (e.key === "Escape") setCandidates([]);
  }

  return (
    <StyledPicker>
      {selectedMovies.length > 0 && (
        <StyledSelectedList aria-label="Selected movies">
          {selectedMovies.map((movie) => (
            <StyledSelectedItem key={movie.id}>
              {getLabel(movie)}
              <StyledRemoveButton
                type="button"
                aria-label={`Remove ${movie.title}`}
                disabled={disabled}
                onClick={() => handleRemove(movie.id)}
              >
                ×
              </StyledRemoveButton>
            </StyledSelectedItem>
          ))}
        </StyledSelectedList>
      )}
      <StyledInput
        type="text"
        role="combobox"
        aria-label="Search movies"
        aria-autocomplete="list"
        aria-expanded={isOpen}
        aria-controls={LISTBOX_ID}
        aria-activedescendant={
          isOpen ? `${LISTBOX_ID}-${candidates[activeIndex].id}` : undefined
        }
        autoComplete="off"
        placeholder={
          isFull ? `Up to ${MAX_MOVIES} movies` : "e.g., Interstellar, Kokuho"
        }
        value={query}
        disabled={disabled || isFull}
        onChange={(e) => handleInput(e.target.value)}
        onKeyDown={handleKeyDown}
      />
      {isOpen && (
        <StyledCandidateList id={LISTBOX_ID} role="listbox">
          {candidates.map((movie, index) => (
            <StyledCandidate
              key={movie.id}
              id={`${LISTBOX_ID}-${movie.id}`}
              role="option"
              aria-selected={index === activeIndex}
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
              <span>
                {getLabel(movie)}
                {movie.originalTitle !== movie.title && (
                  <StyledOriginalTitle>
                    {movie.originalTitle}
                  </StyledOriginalTitle>
                )}
              </span>
            </StyledCandidate>
          ))}
        </StyledCandidateList>
      )}
      {message && <StyledMessage role="status">{message}</StyledMessage>}
    </StyledPicker>
  );
}
