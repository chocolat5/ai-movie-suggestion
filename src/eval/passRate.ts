import type { Grade, Mark, RunView } from "./types";

export interface MarkCount {
  o: number;
  x: number;
  dash: number;
  /** cards with no mark yet */
  blank: number;
}

export const emptyCount = (): MarkCount => ({ o: 0, x: 0, dash: 0, blank: 0 });

export function countMarks(marks: (Mark | null)[], cardCount: number) {
  const count = emptyCount();
  for (let i = 0; i < cardCount; i++) {
    const mark = marks[i] ?? null;
    if (mark === "o") count.o++;
    else if (mark === "x") count.x++;
    else if (mark === "-") count.dash++;
    else count.blank++;
  }
  return count;
}

export function addCounts(a: MarkCount, b: MarkCount): MarkCount {
  return {
    o: a.o + b.o,
    x: a.x + b.x,
    dash: a.dash + b.dash,
    blank: a.blank + b.blank,
  };
}

/** ◯ ÷ (◯ + ×). `-` is left out. null when nothing is graded ◯ or × yet. */
export function passRate(count: MarkCount): number | null {
  const judged = count.o + count.x;
  return judged === 0 ? null : count.o / judged;
}

export function formatPassRate(count: MarkCount): string {
  const rate = passRate(count);
  if (rate === null) return "未採点";
  return `${count.o} ÷ ${count.o + count.x} = ${Math.round(rate * 100)}%`;
}

export interface TagSummary {
  tag: string;
  runCount: number;
  count: MarkCount;
}

/** per tag and overall. A run with several tags counts toward each of them. */
export function summarize(runs: RunView[], grades: Record<string, Grade>) {
  let total = emptyCount();
  let gradedRuns = 0;
  const byTag = new Map<string, TagSummary>();

  for (const run of runs) {
    const grade = grades[run.id];
    if (!grade) continue;

    const count = countMarks(grade.marks, run.cards.length);
    if (count.o + count.x + count.dash > 0) gradedRuns++;
    total = addCounts(total, count);

    for (const tag of grade.tags) {
      const summary = byTag.get(tag) ?? {
        tag,
        runCount: 0,
        count: emptyCount(),
      };
      summary.runCount++;
      summary.count = addCounts(summary.count, count);
      byTag.set(tag, summary);
    }
  }

  const tags = [...byTag.values()].sort((a, b) =>
    a.tag.localeCompare(b.tag, "ja")
  );
  return { total, gradedRuns, tags };
}
