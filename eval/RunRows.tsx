import { useState } from "react";

import styled from "@emotion/styled";

import { getPassRate } from "./passRate";
import type { Grade, Mark, RunMovie, RunView } from "./types";

const StyledRun = styled.tbody`
  border-top: 1px solid var(--c-border-sub);

  td {
    padding: var(--sp-sm);
    vertical-align: top;
  }
`;

const StyledNoWrap = styled.td`
  white-space: nowrap;
`;

const StyledNumber = styled(StyledNoWrap)`
  text-align: right;
  font-variant-numeric: tabular-nums;
`;

const StyledId = styled.span`
  margin: 0 0 0 var(--sp-sm);
  color: var(--c-text-sub);
`;

const StyledInput = styled.dl`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: var(--sp-xs) var(--sp-md);
  margin: 0 0 var(--sp-sm);

  dt {
    color: var(--c-text-sub);
  }

  dd {
    white-space: pre-wrap;
  }
`;

const StyledEmpty = styled.span`
  color: var(--c-text-sub);
`;

const StyledError = styled.p`
  color: var(--c-error);
`;

const StyledChildRow = styled.tr`
  && td {
    padding: 2px var(--sp-sm);
  }

  &:last-of-type td {
    padding-bottom: var(--sp-md);
  }
`;

const StyledMovie = styled.div`
  display: grid;
  grid-template-columns: 24px minmax(0, 320px) auto;
  align-items: center;
  justify-content: start;
  gap: var(--sp-md);
`;

const StyledPoster = styled.img`
  width: 24px;
  height: 36px;
  object-fit: cover;
  background: var(--c-bg);
`;

const StyledPosterBlank = styled.div`
  width: 24px;
  height: 36px;
  background: var(--c-bg);
`;

const StyledMarks = styled.div`
  display: flex;
  gap: var(--sp-xs);
`;

const StyledMarkButton = styled.button`
  width: 36px;
  height: 28px;
  padding: 0;
  color: var(--c-text);
  background: var(--c-bg);
  border-radius: var(--radius-base);
  font-size: var(--fs-sm);
  cursor: pointer;

  &:hover {
    background: var(--c-bg-secondary);
  }

  &[aria-pressed="true"] {
    color: var(--c-text-inverse);
    background: var(--c-bg-inverse);
  }

  &[aria-pressed="true"][data-mark="o"] {
    color: var(--c-success);
    background: var(--c-success-light);
  }

  &[aria-pressed="true"][data-mark="x"] {
    color: var(--c-error);
    background: var(--c-error-light);
  }

  &:focus-visible {
    outline: 2px solid var(--c-primary);
    outline-offset: 2px;
  }
`;

/** looks like plain text until it is hovered or focused */
const StyledNote = styled.textarea`
  display: block;
  width: calc(100% + var(--sp-sm) * 2);
  margin: var(--sp-sm) calc(var(--sp-sm) * -1) 0; /* the text lines up with the rows above */
  padding: var(--sp-xs) var(--sp-sm);
  color: var(--c-text);
  background: transparent;
  border-radius: var(--radius-base);
  line-height: var(--lh-normal);
  resize: none;
  field-sizing: content; /* grows with the text */

  &:hover {
    background: var(--c-bg);
  }

  &:focus {
    min-height: 80px;
    background: var(--c-bg);
    outline: 2px solid var(--c-primary);
  }
`;

const MARK_BUTTONS: { mark: Mark; text: string; label: string }[] = [
  { mark: "o", text: "◯", label: "Matches the expectation" },
  { mark: "x", text: "×", label: "Does not match the expectation" },
  { mark: "-", text: "-", label: "Cannot judge" },
];

/** the number of columns in the table header in EvalApp.tsx */
const COLUMN_COUNT = 6;

const dateFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: "short",
  timeStyle: "short",
});

// year is 0 when TMDB has no release date
const getLabel = ({ title, year }: RunMovie) =>
  year ? `${title} (${year})` : title;

interface RunRowsProps {
  run: RunView;
  /** undefined until the run is graded for the first time */
  grade?: Grade;
  /** false = hide the movies and the note, for an overview */
  showDetails: boolean;
  onSave: (grade: Grade) => Promise<void>;
}

/** one row for the run, one for its input, then one per recommended movie */
export function RunRows({ run, grade, showDetails, onSave }: RunRowsProps) {
  /** the note while it is being edited, null = show the one in `grade` */
  const [draft, setDraft] = useState<string | null>(null);
  const [saveError, setSaveError] = useState("");
  const savedNote = grade?.note ?? "";
  const note = draft ?? savedNote;
  const marks = grade?.marks ?? run.cards.map(() => null);

  const save = async (newMarks: Grade["marks"]) => {
    try {
      const saving = onSave({ marks: newMarks, note });
      setDraft(null); // onSave has already put the note in `grade`
      await saving;
      setSaveError("");
    } catch (err) {
      setSaveError(String(err));
    }
  };

  // pressing the selected mark again clears it
  const toggleMark = (index: number, mark: Mark) =>
    save(
      marks.map((old, i) => (i !== index ? old : old === mark ? null : mark))
    );

  const saveNote = () => {
    // after a failed save, grade already has the new note, so try again anyway
    if (saveError || note !== savedNote) save(marks);
  };

  return (
    <StyledRun>
      <tr>
        <StyledNoWrap>
          {dateFormat.format(new Date(run.startedAt))}
          <StyledId>{run.id}</StyledId>
        </StyledNoWrap>
        <StyledNoWrap>{run.model}</StyledNoWrap>
        <StyledNumber>{run.inputTokens.toLocaleString()}</StyledNumber>
        <StyledNumber>{run.outputTokens.toLocaleString()}</StyledNumber>
        <StyledNumber>{(run.durationMs / 1000).toFixed(1)} s</StyledNumber>
        <StyledNumber>{getPassRate(marks)}</StyledNumber>
      </tr>

      <StyledChildRow>
        <td colSpan={COLUMN_COUNT}>
          <StyledInput>
            <dt>Selected movies</dt>
            <dd>{run.movies.map(getLabel).join(", ")}</dd>
            <dt>Expectation</dt>
            <dd>
              {run.expectation || <StyledEmpty>No expectation</StyledEmpty>}
            </dd>
          </StyledInput>
          {run.error && <StyledError>{run.error}</StyledError>}
          {saveError && <StyledError>Not saved. {saveError}</StyledError>}
        </td>
      </StyledChildRow>

      {/* runs never change, and the same movie can appear twice */}
      {showDetails &&
        run.cards.map((card, index) => (
          <StyledChildRow key={index}>
            <td colSpan={COLUMN_COUNT}>
              <StyledMovie>
                {card.posterPath ? (
                  <StyledPoster
                    src={`https://image.tmdb.org/t/p/w92${card.posterPath}`}
                    alt=""
                  />
                ) : (
                  <StyledPosterBlank />
                )}
                <span>{getLabel(card)}</span>
                <StyledMarks>
                  {MARK_BUTTONS.map(({ mark, text, label }) => (
                    <StyledMarkButton
                      key={mark}
                      type="button"
                      data-mark={mark}
                      aria-label={`${label}: ${card.title}`}
                      aria-pressed={marks[index] === mark}
                      onClick={() => toggleMark(index, mark)}
                    >
                      {text}
                    </StyledMarkButton>
                  ))}
                </StyledMarks>
              </StyledMovie>
            </td>
          </StyledChildRow>
        ))}

      {showDetails && (
        <StyledChildRow>
          <td colSpan={COLUMN_COUNT}>
            <StyledNote
              rows={1}
              placeholder="Add a note"
              aria-label={`Note for run ${run.id}`}
              value={note}
              onChange={(event) => setDraft(event.target.value)}
              onBlur={saveNote}
            />
          </td>
        </StyledChildRow>
      )}
    </StyledRun>
  );
}
