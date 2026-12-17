import { type FormEvent, useState } from "react";

import styled from "@emotion/styled";

import { GRADE_LIMITS } from "./types";

const StyledWrap = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--sp-xs);
`;

const StyledTag = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px 2px 2px var(--sp-sm);
  background: var(--c-bg-secondary);
  border-radius: var(--radius-2xl);
  font-size: var(--fs-sm);

  button {
    width: 20px;
    height: 20px;
    color: var(--c-text-sub);
    background: none;
    border-radius: var(--radius-full);
    cursor: pointer;

    &:hover {
      background: var(--c-bg);
    }
  }
`;

const StyledForm = styled.form`
  display: flex;
  gap: var(--sp-xs);

  input {
    width: 10em;
    padding: 2px var(--sp-sm);
    background: var(--c-bg);
    border-radius: var(--radius-2xl);
    font-size: var(--fs-sm);
  }

  button {
    padding: 2px var(--sp-sm);
    background: var(--c-bg-secondary);
    border-radius: var(--radius-2xl);
    font-size: var(--fs-sm);
    cursor: pointer;
  }
`;

interface TagEditorProps {
  runId: string;
  tags: string[];
  /** tags used on other runs, offered while typing */
  suggestions: string[];
  onChange: (tags: string[]) => void;
}

export function TagEditor({
  runId,
  tags,
  suggestions,
  onChange,
}: TagEditorProps) {
  const [draft, setDraft] = useState("");
  const listId = `tag-suggestions-${runId}`;
  const isFull = tags.length >= GRADE_LIMITS.tags;

  const add = (event: FormEvent) => {
    event.preventDefault();
    const tag = draft.trim();
    if (tag && !isFull && !tags.includes(tag)) onChange([...tags, tag]);
    setDraft("");
  };

  return (
    <StyledWrap>
      {tags.map((tag) => (
        <StyledTag key={tag}>
          {tag}
          <button
            type="button"
            aria-label={`タグ「${tag}」を外す`}
            onClick={() => onChange(tags.filter((t) => t !== tag))}
          >
            ×
          </button>
        </StyledTag>
      ))}
      <StyledForm onSubmit={add}>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          list={listId}
          maxLength={GRADE_LIMITS.tagLength}
          disabled={isFull}
          placeholder={
            isFull ? `タグは${GRADE_LIMITS.tags}個まで` : "タグを追加"
          }
          aria-label="タグを追加"
        />
        <datalist id={listId}>
          {suggestions
            .filter((s) => !tags.includes(s))
            .map((s) => (
              <option key={s} value={s} />
            ))}
        </datalist>
        <button type="submit" disabled={isFull || !draft.trim()}>
          追加
        </button>
      </StyledForm>
    </StyledWrap>
  );
}
