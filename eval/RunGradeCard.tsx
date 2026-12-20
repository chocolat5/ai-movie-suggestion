import styled from "@emotion/styled";

import type { RunMovie, RunView } from "./types";

const StyledCard = styled.article`
  display: grid;
  gap: var(--sp-md);
  padding: var(--sp-lg);
  background: var(--c-bg-alt);
  border-radius: var(--radius-xl);
`;

const StyledMeta = styled.p`
  color: var(--c-text-sub);
  font-size: var(--fs-sm);
`;

const StyledLabel = styled.h3`
  color: var(--c-text-sub);
  font-size: var(--fs-sm);
  font-weight: 600;
`;

const StyledExpectation = styled.p`
  white-space: pre-wrap;
`;

const StyledEmpty = styled.p`
  color: var(--c-text-sub);
`;

const StyledError = styled.p`
  color: var(--c-error);
`;

const StyledMovies = styled.ul`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
  gap: var(--sp-md);
`;

const StyledPoster = styled.img`
  width: 100%;
  aspect-ratio: 2 / 3;
  object-fit: cover;
  border-radius: var(--radius-lg);
  background: var(--c-bg);
`;

const StyledPosterBlank = styled.div`
  display: grid;
  place-items: center;
  aspect-ratio: 2 / 3;
  color: var(--c-text-sub);
  font-size: var(--fs-xs);
  border-radius: var(--radius-lg);
  background: var(--c-bg);
`;

const StyledMovieLink = styled.a`
  display: block;
  margin: var(--sp-sm) 0 0;
  font-size: var(--fs-sm);
  font-weight: 600;
  line-height: var(--lh-tight);
  text-decoration: underline;
  word-break: normal;
`;

// year is 0 when TMDB has no release date
const getLabel = ({ title, year }: RunMovie) =>
  year ? `${title} (${year})` : title;

interface RunGradeCardProps {
  run: RunView;
}

export function RunGradeCard({ run }: RunGradeCardProps) {
  return (
    <StyledCard>
      <StyledMeta>
        {new Date(run.startedAt).toLocaleString()} / {run.id}
      </StyledMeta>

      <section>
        <StyledLabel>Selected movies</StyledLabel>
        <p>{run.movies.map(getLabel).join(", ") || "None"}</p>
      </section>

      <section>
        <StyledLabel>Expectation</StyledLabel>
        {run.expectation ? (
          <StyledExpectation>{run.expectation}</StyledExpectation>
        ) : (
          <StyledEmpty>No expectation</StyledEmpty>
        )}
      </section>

      <section>
        <StyledLabel>Recommendations</StyledLabel>
        {run.error && <StyledError>{run.error}</StyledError>}
        <StyledMovies>
          {/* runs never change, and the same movie can appear twice */}
          {run.cards.map((card, index) => (
            <li key={index}>
              {card.posterPath ? (
                <StyledPoster
                  src={`https://image.tmdb.org/t/p/w185${card.posterPath}`}
                  alt=""
                />
              ) : (
                <StyledPosterBlank>No Image</StyledPosterBlank>
              )}
              <StyledMovieLink
                href={`https://www.themoviedb.org/movie/${card.id}`}
                target="_blank"
              >
                {getLabel(card)}
              </StyledMovieLink>
            </li>
          ))}
        </StyledMovies>
      </section>
    </StyledCard>
  );
}
