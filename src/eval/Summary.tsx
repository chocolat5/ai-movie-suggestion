import styled from "@emotion/styled";

import type { Filter } from "./EvalApp";
import { formatPassRate, type summarize } from "./passRate";
// the rules live in one file; this page shows it as plain text
import rules from "./rules.md?raw";

const StyledSummary = styled.section`
  display: grid;
  gap: var(--sp-md);
  margin: var(--sp-lg) 0 0;
  padding: var(--sp-lg);
  background: var(--c-bg-alt);
  border-radius: var(--radius-xl);
`;

const StyledTotal = styled.p`
  font-size: var(--fs-lg);
  font-weight: 600;

  small {
    display: block;
    margin: var(--sp-xs) 0 0;
    color: var(--c-text-sub);
    font-size: var(--fs-xs);
    font-weight: 400;
  }
`;

const StyledRules = styled.details`
  font-size: var(--fs-sm);

  summary {
    color: var(--c-text-sub);
    cursor: pointer;
  }

  pre {
    margin: var(--sp-sm) 0 0;
    padding: var(--sp-md);
    background: var(--c-bg);
    border-radius: var(--radius-lg);
    font-family: inherit;
    line-height: var(--lh-normal);
    white-space: pre-wrap;
  }
`;

const StyledTable = styled.table`
  width: 100%;
  border-collapse: collapse;
  font-size: var(--fs-sm);

  th,
  td {
    padding: var(--sp-xs) var(--sp-sm);
    border-bottom: 1px solid var(--c-border-light);
    text-align: right;
  }

  th:first-of-type,
  td:first-of-type {
    text-align: left;
  }

  th {
    color: var(--c-text-sub);
    font-weight: 400;
  }
`;

const StyledFilters = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-xs);
`;

const StyledFilterButton = styled.button`
  padding: 2px var(--sp-md);
  color: var(--c-text);
  background: var(--c-bg);
  border-radius: var(--radius-4xl);
  font-size: var(--fs-sm);
  cursor: pointer;

  &[aria-pressed="true"] {
    color: var(--c-text-inverse);
    background: var(--c-bg-inverse);
  }
`;

interface SummaryProps {
  summary: ReturnType<typeof summarize>;
  runCount: number;
  filter: Filter;
  onFilter: (filter: Filter) => void;
}

export function Summary({ summary, runCount, filter, onFilter }: SummaryProps) {
  const { total, gradedRuns, tags } = summary;
  const isTag = (tag: string) => filter.kind === "tag" && filter.tag === tag;

  return (
    <StyledSummary aria-label="合格率">
      <StyledTotal>
        全体の合格率: {formatPassRate(total)}
        <small>
          採点した記録 {gradedRuns} / {runCount} 件 ・ ◯ {total.o} ・ ×{" "}
          {total.x} ・ - {total.dash}（- は分母に入れない）
        </small>
      </StyledTotal>

      <StyledRules>
        <summary>評価のルール</summary>
        <pre>{rules}</pre>
      </StyledRules>

      {tags.length > 0 && (
        <StyledTable>
          <thead>
            <tr>
              <th>タグ</th>
              <th>記録</th>
              <th>◯</th>
              <th>×</th>
              <th>-</th>
              <th>合格率</th>
            </tr>
          </thead>
          <tbody>
            {tags.map(({ tag, runCount: tagRuns, count }) => (
              <tr key={tag}>
                <td>{tag}</td>
                <td>{tagRuns}</td>
                <td>{count.o}</td>
                <td>{count.x}</td>
                <td>{count.dash}</td>
                <td>{formatPassRate(count)}</td>
              </tr>
            ))}
          </tbody>
        </StyledTable>
      )}

      <StyledFilters role="group" aria-label="表示する記録">
        <StyledFilterButton
          type="button"
          aria-pressed={filter.kind === "all"}
          onClick={() => onFilter({ kind: "all" })}
        >
          すべて
        </StyledFilterButton>
        <StyledFilterButton
          type="button"
          aria-pressed={filter.kind === "ungraded"}
          onClick={() => onFilter({ kind: "ungraded" })}
        >
          未採点
        </StyledFilterButton>
        {tags.map(({ tag }) => (
          <StyledFilterButton
            key={tag}
            type="button"
            aria-pressed={isTag(tag)}
            onClick={() => onFilter({ kind: "tag", tag })}
          >
            {tag}
          </StyledFilterButton>
        ))}
      </StyledFilters>
    </StyledSummary>
  );
}
