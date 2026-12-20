import { useEffect, useState } from "react";

import styled from "@emotion/styled";

import { fetchRuns } from "./api";
import { RunGradeCard } from "./RunGradeCard";
import type { RunsResponse } from "./types";

const StyledMain = styled.main`
  display: grid;
  gap: var(--sp-lg);
  max-width: var(--container-md);
  margin: 0 auto;
  padding: var(--sp-xl) var(--sp-md);
`;

const StyledTitle = styled.h1`
  font-size: var(--fs-xl);
  font-weight: 600;
`;

const StyledErrorCard = styled.div`
  padding: var(--sp-md) var(--sp-lg);
  color: var(--c-error);
  background: var(--c-bg-alt);
  border: 1px solid var(--c-error);
  border-radius: var(--radius-xl);
`;

export function EvalApp() {
  const [data, setData] = useState<RunsResponse | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchRuns()
      .then(setData)
      .catch((err) => setError(String(err)));
  }, []);

  return (
    <StyledMain>
      <StyledTitle>Run Viewer</StyledTitle>
      {error && (
        <StyledErrorCard>Could not load the runs. {error}</StyledErrorCard>
      )}
      {!data && !error && <p>Loading...</p>}
      {data?.brokenLines.map(({ lineNumber, error }) => (
        <StyledErrorCard key={lineNumber}>
          Line {lineNumber} could not be read. {error}
        </StyledErrorCard>
      ))}
      {data?.runs.length === 0 && <p>No runs yet</p>}
      {data?.runs.map((run) => (
        <RunGradeCard key={run.id} run={run} />
      ))}
    </StyledMain>
  );
}
