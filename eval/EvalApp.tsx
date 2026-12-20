import { useEffect, useState } from "react";

import styled from "@emotion/styled";

import { fetchRuns, putGrade } from "./api";
import { getPassRate } from "./passRate";
import rules from "./rules.md?raw";
import { RunRows } from "./RunRows";
import type { Grade, RunsResponse } from "./types";

const StyledMain = styled.main`
  min-height: 100vh;
  max-width: var(--container-lg);
  margin: 0 auto;
  padding: var(--sp-lg);
  background: var(--c-bg-alt);
  font-size: var(--fs-sm);
`;

const StyledHeader = styled.header`
  display: flex;
  align-items: center;
  gap: var(--sp-lg);
  margin: 0 0 var(--sp-md);
`;

const StyledTitle = styled.h1`
  font-size: var(--fs-md);
  font-weight: 600;
`;

const StyledRules = styled.details`
  margin: 0 0 var(--sp-md);

  summary {
    cursor: pointer;
  }

  pre {
    margin: var(--sp-sm) 0 0;
    padding: var(--sp-md);
    background: var(--c-bg);
    border-radius: var(--radius-base);
    font-family: inherit;
    white-space: pre-wrap;
  }
`;

const StyledTable = styled.table`
  width: 100%;

  th {
    position: sticky;
    top: 0;
    z-index: 1;
    padding: var(--sp-sm);
    color: var(--c-text-sub);
    background: var(--c-bg-alt);
    font-size: var(--fs-xs);
    font-weight: 600;
    text-align: left;
    white-space: nowrap;
  }

  th[data-number] {
    text-align: right;
  }
`;

const StyledError = styled.p`
  margin: 0 0 var(--sp-sm);
  color: var(--c-error);
`;

export function EvalApp() {
  const [data, setData] = useState<RunsResponse | null>(null);
  const [error, setError] = useState("");
  const [showDetails, setShowDetails] = useState(true);

  useEffect(() => {
    fetchRuns()
      .then(setData)
      .catch((err) => setError(String(err)));
  }, []);

  const saveGrade = (runId: string, grade: Grade) => {
    setData(
      (prev) => prev && { ...prev, grades: { ...prev.grades, [runId]: grade } }
    );
    return putGrade(runId, grade);
  };

  // every mark counts the same, so this is not the average of the runs
  const allMarks =
    data?.runs.flatMap((run) => data.grades[run.id]?.marks ?? []) ?? [];

  return (
    <StyledMain>
      <StyledHeader>
        <StyledTitle>Run Viewer</StyledTitle>
        <p>
          Overall pass rate: <strong>{getPassRate(allMarks)}</strong>
        </p>
        <label>
          <input
            type="checkbox"
            checked={showDetails}
            onChange={(event) => setShowDetails(event.target.checked)}
          />{" "}
          Show movies and notes
        </label>
      </StyledHeader>

      <StyledRules>
        <summary>How to grade</summary>
        <pre>{rules}</pre>
      </StyledRules>

      {error && <StyledError>Could not load the runs. {error}</StyledError>}
      {!data && !error && <p>Loading...</p>}
      {data?.brokenLines.map(({ lineNumber, error }) => (
        <StyledError key={lineNumber}>
          Line {lineNumber} could not be read. {error}
        </StyledError>
      ))}
      {data?.runs.length === 0 && <p>No runs yet</p>}

      {data && data.runs.length > 0 && (
        <StyledTable>
          <thead>
            <tr>
              <th>Run</th>
              <th>Model</th>
              <th data-number>Input tokens</th>
              <th data-number>Output tokens</th>
              <th data-number>Duration</th>
              <th data-number>Pass rate</th>
            </tr>
          </thead>
          {data.runs.map((run) => (
            <RunRows
              key={run.id}
              run={run}
              grade={data.grades[run.id]}
              showDetails={showDetails}
              onSave={(grade) => saveGrade(run.id, grade)}
            />
          ))}
        </StyledTable>
      )}
    </StyledMain>
  );
}
