import type { Grade } from "./types";

/**
 * ◯ ÷ (◯ + ×), as text with the counts: "60% (3/5)"
 * "-" and movies without a mark are left out
 */
export function getPassRate(marks: Grade["marks"]): string {
  const passed = marks.filter((mark) => mark === "o").length;
  const failed = marks.filter((mark) => mark === "x").length;
  const judged = passed + failed;

  // 0 ÷ 0 is NaN, and "0%" would look like every movie failed
  if (judged === 0) return "n/a";
  return `${Math.round((passed / judged) * 100)}% (${passed}/${judged})`;
}
