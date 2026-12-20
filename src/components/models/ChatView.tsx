import { useRef, useState } from "react";

import styled from "@emotion/styled";
import type { FormEvent } from "react";
import { flushSync } from "react-dom";

import { MoviePicker } from "@/components/models/MoviePicker";
import { MailSend as MailSendIcon } from "@/components/ui/Icons";
import { Loading } from "@/components/ui/Loading";
import { MovieCard } from "@/components/ui/MovieCard";
import type { AssistantMessage, Movie } from "@/types";
import { getChat } from "@/utils/api";
import { getMovieLabel } from "@/utils/movie";

const MAX_MOVIES = 5;

const StyledLoading = styled.div`
  display: flex;
  gap: var(--sp-md);
  flex-direction: column;
  align-items: center;
  justify-content: center;
  margin: var(--sp-md) 0 0;
`;

const StyledLoadingMessage = styled.p`
  font-size: var(--fs-md);
`;

const StyledIntroText = styled.p`
  margin: 0 0 var(--sp-lg);
  font-size: var(--fs-md);
`;

const StyledFormWrap = styled.div`
  max-width: var(--container-sm);
  margin: 0 auto;
`;

const StyledForm = styled.form`
  display: grid;
  padding: var(--sp-md);
  background-color: var(--c-bg-alt);
  border: 2px solid var(--primary);
  border-radius: var(--radius-xl);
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

const StyledHint = styled.p`
  color: var(--c-text-sub);
  font-size: var(--fs-sm);
`;

const StyledNotice = styled.p`
  margin: var(--sp-sm) 0 0;
  color: var(--c-error);
  font-size: var(--fs-sm);
`;

const StyledExpectationLabel = styled.label`
  display: block;
  margin: var(--sp-lg) 0 var(--sp-sm);
  color: var(--c-text-sub);
  font-size: var(--fs-sm);
`;

const StyledExpectationInput = styled.textarea`
  display: block;
  width: 100%;
  min-height: 6em;
  padding: var(--sp-md);
  border: 1px dashed var(--c-text-sub);
  border-radius: var(--radius-xl);
  background: none;
  color: var(--c-text);
  resize: vertical;

  &:disabled {
    opacity: 0.5;
  }
`;

const StyledButton = styled.button`
  grid-column: 1 / -1;
  align-self: end;
  justify-self: end;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 8px;
  border: 2px solid var(--primary);
  cursor: pointer;
  z-index: 1;

  &[disabled] {
    cursor: default;
    opacity: 0.5;
  }

  svg {
    width: 20px;
    height: 20px;
  }
`;

const StyledResultWrap = styled.div`
  max-width: var(--container-lg);
  min-height: 100vh;
  margin: 0 auto;
  padding: var(--sp-lg) var(--sp-xl);
`;

const StyledList = styled.div`
  display: grid;
  gap: 20px;
  grid-template-columns: 1fr;

  @media screen and (min-width: 600px) {
    grid-template-columns: repeat(2, 1fr);
  }
`;

export function ChatView() {
  const [result, setResult] = useState<AssistantMessage | null>(null);
  const [selectedMovies, setSelectedMovies] = useState<Movie[]>([]);
  // for evaluation (dev only): saved in the run log, never sent to Claude
  const [expectation, setExpectation] = useState("");
  const [notice, setNotice] = useState("");
  const targetRef = useRef<HTMLDivElement | null>(null);
  const browserLang = navigator.language;
  // the field is hidden in production, so it is required only in dev
  const isExpectationMissing = import.meta.env.DEV && expectation.trim() === "";

  function handleSelect(movie: Movie) {
    if (selectedMovies.some((selected) => selected.id === movie.id)) {
      setNotice(`${movie.title} is already selected.`);
      return;
    }
    setNotice("");
    setSelectedMovies([...selectedMovies, movie]);
  }

  function handleRemove(id: number) {
    setNotice("");
    setSelectedMovies(selectedMovies.filter((movie) => movie.id !== id));
  }

  async function handleChat(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const movieIds = selectedMovies.map((movie) => movie.id);

    // Add empty assistant message
    setNotice("");
    setResult({ role: "assistant", introText: "", isLoading: true });

    try {
      // sream and update the last message
      const res = await getChat(movieIds, expectation.trim(), browserLang);

      flushSync(() => {
        setResult({
          role: "assistant",
          recommendations: res.recommendations,
          introText: res.introText,
          isLoading: false,
        });
      });

      // window scroll
      targetRef.current?.scrollIntoView({ behavior: "smooth" });
    } catch (err) {
      console.error(err);
      setResult(null);
      setNotice("Could not get recommendations. Please try again.");
    }
  }

  return (
    <>
      <StyledFormWrap>
        <StyledForm method="post" onSubmit={handleChat}>
          {selectedMovies.length > 0 && (
            <StyledSelectedList aria-label="Selected movies">
              {selectedMovies.map((movie) => (
                <StyledSelectedItem key={movie.id}>
                  {getMovieLabel(movie)}
                  <StyledRemoveButton
                    type="button"
                    aria-label={`Remove ${movie.title}`}
                    disabled={result?.isLoading}
                    onClick={() => handleRemove(movie.id)}
                  >
                    ×
                  </StyledRemoveButton>
                </StyledSelectedItem>
              ))}
            </StyledSelectedList>
          )}
          {selectedMovies.length < MAX_MOVIES ? (
            <MoviePicker onSelect={handleSelect} disabled={result?.isLoading} />
          ) : (
            <StyledHint role="status">
              {MAX_MOVIES} movies selected. Remove one to pick another.
            </StyledHint>
          )}
          {notice && <StyledNotice role="status">{notice}</StyledNotice>}
          <StyledButton
            aria-label="Send"
            disabled={
              result?.isLoading ||
              selectedMovies.length === 0 ||
              isExpectationMissing
            }
          >
            <MailSendIcon />
          </StyledButton>
        </StyledForm>
        {import.meta.env.DEV && (
          <>
            <StyledExpectationLabel htmlFor="expectation">
              Expectation (required, for evaluation, not sent to the AI)
            </StyledExpectationLabel>
            <StyledExpectationInput
              id="expectation"
              value={expectation}
              onChange={(e) => setExpectation(e.target.value)}
              disabled={result?.isLoading}
            />
          </>
        )}
      </StyledFormWrap>
      {result && (
        <>
          {result.isLoading ? (
            <StyledLoading>
              <StyledLoadingMessage>
                Preparing recommendations...
              </StyledLoadingMessage>
              <Loading />
            </StyledLoading>
          ) : (
            <StyledResultWrap ref={targetRef}>
              {result.recommendations && (
                <>
                  <StyledIntroText>{result.introText}</StyledIntroText>
                  <StyledList>
                    {result?.recommendations.map((r) => (
                      <MovieCard key={r.title} movie={r} />
                    ))}
                  </StyledList>
                </>
              )}
            </StyledResultWrap>
          )}
        </>
      )}
    </>
  );
}
