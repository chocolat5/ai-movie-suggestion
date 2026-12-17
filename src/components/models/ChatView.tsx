import { useRef, useState } from "react";

import styled from "@emotion/styled";
import type { FormEvent } from "react";
import { flushSync } from "react-dom";

import { MoviePicker } from "@/components/models/MoviePicker";
import { MailSend as MailSendIcon } from "@/components/ui/Icons";
import { Loading } from "@/components/ui/Loading";
import { MovieCard } from "@/components/ui/MovieCard";
import type { AssistantMessage, Movie } from "@/types/types";
import { getChat } from "@/utils/api";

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

const StyledExpectation = styled.label`
  display: grid;
  gap: var(--sp-xs);
  margin: var(--sp-md) 0 0;
  font-size: var(--fs-sm);
  color: var(--c-text-sub);

  textarea {
    width: 100%;
    min-height: 4em;
    resize: vertical;
    font-size: var(--fs-base);
    color: var(--c-text);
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
  const targetRef = useRef<HTMLDivElement | null>(null);
  const browserLang = navigator.language;

  async function handleChat(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    // Add empty assistant message
    setResult({ role: "assistant", introText: "", isLoading: true });

    // sream and update the last message
    const res = await getChat(
      selectedMovies.map((movie) => movie.id),
      browserLang,
      expectation
    );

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
  }

  return (
    <>
      <StyledFormWrap>
        <StyledForm method="post" onSubmit={handleChat}>
          <MoviePicker
            selectedMovies={selectedMovies}
            onChange={setSelectedMovies}
            disabled={result?.isLoading}
          />
          {import.meta.env.DEV && (
            <StyledExpectation>
              Expectation (for evaluation, not sent to the AI)
              <textarea
                value={expectation}
                onChange={(e) => setExpectation(e.target.value)}
                disabled={result?.isLoading}
              />
            </StyledExpectation>
          )}
          <StyledButton
            aria-label="Send"
            disabled={result?.isLoading || selectedMovies.length === 0}
          >
            <MailSendIcon />
          </StyledButton>
        </StyledForm>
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
