import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import styled from "@emotion/styled";

import { fetchRuns, putGrade } from "./api";
import { summarize } from "./passRate";
import { RunGradeCard, type SaveStatus } from "./RunGradeCard";
import { Summary } from "./Summary";
import type { Grade, RunsResponse, RunView } from "./types";

// thoughts are saved a moment after typing stops; marks and tags right away
const THOUGHTS_SAVE_DELAY_MS = 800;

/** what the list shows: everything, runs not graded yet, or one tag */
export type Filter =
  { kind: "all" } | { kind: "ungraded" } | { kind: "tag"; tag: string };

const StyledWrap = styled.main`
  max-width: var(--container-md);
  margin: 0 auto;
  padding: var(--sp-2xl) var(--sp-lg);
`;

const StyledHeader = styled.header`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-md);

  h1 {
    font-size: var(--fs-xl);
    font-weight: 600;
  }
`;

const StyledButton = styled.button`
  padding: var(--sp-xs) var(--sp-md);
  color: var(--c-text);
  background: var(--c-bg-secondary);
  border-radius: var(--radius-4xl);
  font-size: var(--fs-sm);
  cursor: pointer;

  &:disabled {
    opacity: 0.4;
    cursor: default;
  }
`;

const StyledNote = styled.p`
  margin: var(--sp-md) 0 0;
  color: var(--c-text-sub);
  font-size: var(--fs-sm);
`;

const StyledList = styled.div`
  display: grid;
  gap: var(--sp-lg);
  margin: var(--sp-xl) 0 0;
`;

function emptyGrade(run: RunView): Grade {
  return { marks: run.cards.map(() => null), thoughts: "", tags: [] };
}

function isGraded(grade: Grade | undefined) {
  return !!grade && grade.marks.some((mark) => mark !== null);
}

/** one mark per card, even if grades.json was edited by hand */
function normalizeGrades(runs: RunView[], grades: Record<string, Grade>) {
  const normalized: Record<string, Grade> = {};
  for (const run of runs) {
    const grade = grades[run.id];
    if (!grade) continue;
    normalized[run.id] = {
      ...grade,
      marks: run.cards.map((_, i) => grade.marks?.[i] ?? null),
      tags: Array.isArray(grade.tags) ? grade.tags : [],
      thoughts: typeof grade.thoughts === "string" ? grade.thoughts : "",
    };
  }
  return normalized;
}

/** null = show every run */
function pickVisibleIds(
  filter: Filter,
  runs: RunView[],
  grades: Record<string, Grade>
): Set<string> | null {
  if (filter.kind === "all") return null;
  const ids = runs
    .filter((run) =>
      filter.kind === "ungraded"
        ? !isGraded(grades[run.id])
        : grades[run.id]?.tags.includes(filter.tag)
    )
    .map((run) => run.id);
  return new Set(ids);
}

export function EvalApp() {
  const [data, setData] = useState<RunsResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [grades, setGrades] = useState<Record<string, Grade>>({});
  const [statuses, setStatuses] = useState<Record<string, SaveStatus>>({});
  const [saveErrors, setSaveErrors] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<Filter>({ kind: "all" });
  // which runs the filter shows is decided when the filter is chosen, not on every edit,
  // so a card does not vanish while you are grading it
  const [visibleIds, setVisibleIds] = useState<Set<string> | null>(null);

  // the latest grades, read by saves that run later (state in a closure would be stale)
  const gradesRef = useRef<Record<string, Grade>>({});
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  // saves of one run go one after another, so the last edit is the one that stays
  const queues = useRef(new Map<string, Promise<void>>());
  const latestSave = useRef(new Map<string, number>());

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const response = await fetchRuns();
      const loaded = normalizeGrades(response.runs, response.grades);
      gradesRef.current = loaded;
      setGrades(loaded);
      setData(response);
      setStatuses({});
      setSaveErrors({});
      setFilter({ kind: "all" });
      setVisibleIds(null);
    } catch (err) {
      setLoadError(String(err));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const setStatus = (runId: string, status: SaveStatus) =>
    setStatuses((prev) => ({ ...prev, [runId]: status }));

  const save = useCallback((runId: string) => {
    timers.current.delete(runId);
    const saveId = (latestSave.current.get(runId) ?? 0) + 1;
    latestSave.current.set(runId, saveId);
    setStatus(runId, "saving");

    const previous = queues.current.get(runId) ?? Promise.resolve();
    const next = previous.then(async () => {
      // read the grade when this save actually starts, so it is never older than the screen
      const grade = gradesRef.current[runId];
      try {
        await putGrade(runId, grade);
        if (latestSave.current.get(runId) === saveId) setStatus(runId, "saved");
      } catch (err) {
        if (latestSave.current.get(runId) === saveId) {
          setStatus(runId, "error");
          setSaveErrors((prev) => ({ ...prev, [runId]: String(err) }));
        }
      }
    });
    queues.current.set(runId, next);
  }, []);

  const updateGrade = useCallback(
    (runId: string, grade: Grade, delayMs = 0) => {
      gradesRef.current = { ...gradesRef.current, [runId]: grade };
      setGrades(gradesRef.current);
      setStatus(runId, "pending");

      clearTimeout(timers.current.get(runId));
      if (delayMs === 0) save(runId);
      else
        timers.current.set(
          runId,
          setTimeout(() => save(runId), delayMs)
        );
    },
    [save]
  );

  // save right away if a delayed save is waiting (e.g. when leaving the thoughts box)
  const flush = useCallback(
    (runId: string) => {
      const timer = timers.current.get(runId);
      if (timer === undefined) return;
      clearTimeout(timer);
      save(runId);
    },
    [save]
  );

  const isBusy = Object.values(statuses).some(
    (status) => status === "pending" || status === "saving"
  );
  const hasUnsaved =
    isBusy || Object.values(statuses).some((status) => status === "error");

  // warn before closing the tab while something is not saved yet
  useEffect(() => {
    if (!hasUnsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasUnsaved]);

  const runs = useMemo(() => data?.runs ?? [], [data]);
  const summary = useMemo(() => summarize(runs, grades), [runs, grades]);
  const allTags = useMemo(() => summary.tags.map((t) => t.tag), [summary]);

  const visibleRuns = visibleIds
    ? runs.filter((run) => visibleIds.has(run.id))
    : runs;

  const chooseFilter = (next: Filter) => {
    setFilter(next);
    setVisibleIds(pickVisibleIds(next, runs, gradesRef.current));
  };

  return (
    <StyledWrap>
      <StyledHeader>
        <h1>Run Viewer</h1>
        <StyledButton
          type="button"
          onClick={() => {
            // a failed save is only on screen; reloading would drop it
            if (
              hasUnsaved &&
              !window.confirm(
                "保存できていない変更があります。読み込み直すと消えます。よいですか？"
              )
            )
              return;
            load();
          }}
          disabled={isBusy}
        >
          再読み込み
        </StyledButton>
      </StyledHeader>

      {loadError && (
        <StyledNote role="alert">読み込めませんでした: {loadError}</StyledNote>
      )}
      {data && data.skippedLines > 0 && (
        <StyledNote>
          runs.jsonl のうち {data.skippedLines}{" "}
          行は読めなかったので飛ばしました。
        </StyledNote>
      )}

      {data && (
        <>
          <Summary
            summary={summary}
            runCount={runs.length}
            filter={filter}
            onFilter={chooseFilter}
          />
          <StyledList>
            {visibleRuns.map((run) => (
              <RunGradeCard
                key={run.id}
                run={run}
                grade={grades[run.id] ?? emptyGrade(run)}
                status={statuses[run.id] ?? "idle"}
                saveError={saveErrors[run.id]}
                allTags={allTags}
                onChange={(grade) => updateGrade(run.id, grade)}
                onThoughtsChange={(grade) =>
                  updateGrade(run.id, grade, THOUGHTS_SAVE_DELAY_MS)
                }
                onThoughtsBlur={() => flush(run.id)}
                onRetry={() => save(run.id)}
              />
            ))}
            {visibleRuns.length === 0 && (
              <StyledNote>該当する記録はありません。</StyledNote>
            )}
          </StyledList>
        </>
      )}
    </StyledWrap>
  );
}
