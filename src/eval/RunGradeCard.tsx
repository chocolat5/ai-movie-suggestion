import styled from "@emotion/styled";

import { countMarks, formatPassRate } from "./passRate";
import { TagEditor } from "./TagEditor";
import { type Grade, GRADE_LIMITS, type Mark, type RunView } from "./types";

export type SaveStatus = "idle" | "pending" | "saving" | "saved" | "error";

const MARK_BUTTONS: {
  mark: Mark;
  label: string;
  title: string;
  color: string;
}[] = [
  { mark: "o", label: "◯", title: "◯ 期待に合う", color: "#2e7d4f" },
  { mark: "x", label: "×", title: "× 期待に合わない", color: "#c0392b" },
  { mark: "-", label: "-", title: "- 判定できない", color: "#6b6b6b" },
];

const STATUS_TEXT: Record<SaveStatus, string> = {
  idle: "",
  pending: "入力中…",
  saving: "保存中…",
  saved: "保存しました",
  error: "保存できませんでした",
};

const StyledCard = styled.article`
  display: grid;
  gap: var(--sp-md);
  padding: var(--sp-lg);
  background: var(--c-bg-alt);
  border-radius: var(--radius-xl);
`;

const StyledTop = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--sp-sm);
`;

const StyledWhen = styled.p`
  font-size: var(--fs-base);
  font-weight: 600;

  code {
    margin-left: var(--sp-sm);
    color: var(--c-text-sub);
    font-size: var(--fs-sm);
    font-weight: 400;
  }
`;

const StyledRate = styled.p<{ graded: boolean }>`
  padding: 2px var(--sp-sm);
  color: ${({ graded }) => (graded ? "var(--c-text-inverse)" : "var(--c-text-sub)")};
  background: ${({ graded }) => (graded ? "var(--c-bg-inverse)" : "var(--c-bg)")};
  border-radius: var(--radius-2xl);
  font-size: var(--fs-sm);
  font-weight: 600;
`;

const StyledMeta = styled.p`
  color: var(--c-text-sub);
  font-size: var(--fs-xs);
`;

const StyledSection = styled.section`
  display: grid;
  gap: var(--sp-xs);

  h3 {
    color: var(--c-text-sub);
    font-size: var(--fs-xs);
    font-weight: 600;
  }
`;

const StyledChips = styled.ul`
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-xs);
  list-style: none;

  li {
    padding: 2px var(--sp-sm);
    border: 1px solid var(--c-border);
    border-radius: var(--radius-2xl);
    font-size: var(--fs-sm);
  }
`;

const StyledExpectation = styled.p<{ empty: boolean }>`
  color: ${({ empty }) => (empty ? "var(--c-text-light)" : "var(--c-text)")};
  font-size: var(--fs-base);
  white-space: pre-wrap;
`;

const StyledMovies = styled.ol`
  display: grid;
  gap: var(--sp-sm);
  list-style: none;
`;

const StyledMovie = styled.li`
  display: grid;
  grid-template-columns: 40px 1fr auto;
  align-items: center;
  gap: var(--sp-md);

  img,
  .blank {
    width: 40px;
    aspect-ratio: 2 / 3;
    object-fit: cover;
    border-radius: var(--radius-base);
    background: var(--c-bg);
  }

  a {
    color: var(--c-text);
    font-size: var(--fs-base);
    text-decoration: none;

    &:hover {
      text-decoration: underline;
    }
  }

  span {
    margin-left: var(--sp-xs);
    color: var(--c-text-sub);
    font-size: var(--fs-sm);
  }
`;

const StyledMarks = styled.div`
  display: flex;
  gap: var(--sp-xs);
`;

const StyledMarkButton = styled.button<{ color: string }>`
  width: 36px;
  height: 36px;
  color: ${({ color }) => color};
  background: var(--c-bg-alt);
  border: 1px solid var(--c-border);
  border-radius: var(--radius-full);
  font-size: var(--fs-base);
  font-weight: 600;
  cursor: pointer;

  &[aria-pressed="true"] {
    color: var(--c-text-inverse);
    background: ${({ color }) => color};
    border-color: ${({ color }) => color};
  }
`;

const StyledDetails = styled.details`
  color: var(--c-text-sub);
  font-size: var(--fs-sm);

  summary {
    cursor: pointer;
  }

  p {
    margin: var(--sp-xs) 0 0;
    white-space: pre-wrap;
  }
`;

const StyledError = styled.p`
  color: #c0392b;
  font-size: var(--fs-sm);
`;

const StyledTextarea = styled.textarea`
  width: 100%;
  min-height: 5em;
  padding: var(--sp-sm);
  color: var(--c-text);
  background: var(--c-bg);
  border-radius: var(--radius-lg);
  font-size: var(--fs-sm);
  line-height: var(--lh-normal);
  resize: vertical;
`;

const StyledFooter = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--sp-sm);
  min-height: 1.5em;
  color: var(--c-text-sub);
  font-size: var(--fs-xs);

  button {
    padding: 2px var(--sp-sm);
    background: var(--c-bg-secondary);
    border-radius: var(--radius-4xl);
    cursor: pointer;
  }
`;

const dateFormat = new Intl.DateTimeFormat("ja-JP", {
  dateStyle: "short",
  timeStyle: "short",
});

interface RunGradeCardProps {
  run: RunView;
  grade: Grade;
  status: SaveStatus;
  /** why the last save failed, shown next to the retry button */
  saveError?: string;
  allTags: string[];
  onChange: (grade: Grade) => void;
  onThoughtsChange: (grade: Grade) => void;
  onThoughtsBlur: () => void;
  onRetry: () => void;
}

// All text from the run (titles, AI intro, errors) is rendered as plain text, never as HTML.
export function RunGradeCard({
  run,
  grade,
  status,
  saveError,
  allTags,
  onChange,
  onThoughtsChange,
  onThoughtsBlur,
  onRetry,
}: RunGradeCardProps) {
  const count = countMarks(grade.marks, run.cards.length);
  const graded = count.o + count.x > 0;

  const setMark = (index: number, mark: Mark) => {
    const marks = run.cards.map((_, i) => grade.marks[i] ?? null);
    // pressing the chosen mark again clears it
    marks[index] = marks[index] === mark ? null : mark;
    onChange({ ...grade, marks });
  };

  const inputMovies =
    run.inputMovies.length > 0
      ? run.inputMovies.map((m) =>
          m.year ? `${m.title} (${m.year})` : m.title
        )
      : (run.inputText?.split("\n").filter(Boolean) ?? []);

  return (
    <StyledCard aria-labelledby={`run-${run.id}`}>
      <StyledTop>
        <StyledWhen id={`run-${run.id}`}>
          {dateFormat.format(new Date(run.startedAt))}
          <code>{run.id}</code>
        </StyledWhen>
        <StyledRate graded={graded} title="◯ ÷ (◯ + ×)。- は分母に入れない">
          {formatPassRate(count)}
        </StyledRate>
      </StyledTop>
      <StyledMeta>
        {run.model} / {(run.durationMs / 1000).toFixed(1)}秒 / 入力{" "}
        {run.inputTokens.toLocaleString()}・出力{" "}
        {run.outputTokens.toLocaleString()} トークン
      </StyledMeta>

      <StyledSection>
        <h3>入力の映画</h3>
        <StyledChips>
          {inputMovies.map((movie, i) => (
            <li key={i}>{movie}</li>
          ))}
        </StyledChips>
      </StyledSection>

      <StyledSection>
        <h3>期待</h3>
        <StyledExpectation empty={!run.expectation}>
          {run.expectation ?? "（期待なし）"}
        </StyledExpectation>
      </StyledSection>

      <StyledSection>
        <h3>推薦された映画</h3>
        {run.error && <StyledError>エラー: {run.error}</StyledError>}
        {run.cards.length === 0 && !run.error && (
          <StyledError>推薦された映画はありません</StyledError>
        )}
        <StyledMovies>
          {run.cards.map((card, i) => (
            <StyledMovie key={i}>
              {card.posterPath ? (
                <img
                  src={`https://image.tmdb.org/t/p/w92${card.posterPath}`}
                  alt=""
                  loading="lazy"
                />
              ) : (
                <div className="blank" />
              )}
              <div>
                {card.id ? (
                  <a
                    href={`https://www.themoviedb.org/movie/${card.id}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {card.title}
                  </a>
                ) : (
                  card.title
                )}
                <span>{card.year || ""}</span>
              </div>
              <StyledMarks role="group" aria-label={`${card.title} の採点`}>
                {MARK_BUTTONS.map(({ mark, label, title, color }) => (
                  <StyledMarkButton
                    key={mark}
                    type="button"
                    color={color}
                    title={title}
                    aria-label={title}
                    aria-pressed={grade.marks[i] === mark}
                    onClick={() => setMark(i, mark)}
                  >
                    {label}
                  </StyledMarkButton>
                ))}
              </StyledMarks>
            </StyledMovie>
          ))}
        </StyledMovies>
        {run.introText && (
          <StyledDetails>
            <summary>AIの紹介文</summary>
            <p>{run.introText}</p>
          </StyledDetails>
        )}
      </StyledSection>

      <StyledSection>
        <h3>タグ</h3>
        <TagEditor
          runId={run.id}
          tags={grade.tags}
          suggestions={allTags}
          onChange={(tags) => onChange({ ...grade, tags })}
        />
      </StyledSection>

      <StyledSection>
        <h3>
          <label htmlFor={`thoughts-${run.id}`}>thoughts</label>
        </h3>
        <StyledTextarea
          id={`thoughts-${run.id}`}
          value={grade.thoughts}
          onChange={(e) =>
            onThoughtsChange({ ...grade, thoughts: e.target.value })
          }
          onBlur={onThoughtsBlur}
          maxLength={GRADE_LIMITS.thoughtsLength}
        />
      </StyledSection>

      <StyledFooter aria-live="polite">
        {STATUS_TEXT[status]}
        {status === "error" && saveError && `（${saveError}）`}
        {status === "error" && (
          <button type="button" onClick={onRetry}>
            もう一度保存
          </button>
        )}
      </StyledFooter>
    </StyledCard>
  );
}
