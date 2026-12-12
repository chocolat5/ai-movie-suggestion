// Adds a run to docs/prompt-result.md in the format used there by hand.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const HEADING = "# prompt の結果\n";

export function formatRun(run) {
  const date = new Date(run.startedAt).toLocaleString("sv-SE").slice(0, 16);
  const sumTokens = (key) =>
    run.claudeCalls.reduce((sum, call) => sum + call[key], 0);

  const movies = run.movies
    .map((movie) => `${movie.title} (${movie.year})`)
    .join(", ");

  const response = run.error
    ? [`error: ${run.error}`]
    : [
        run.claudeOutput.introText,
        "",
        ...run.cards.map(
          (card) =>
            `- ${card.matchPercentage}% match ${card.title} ${card.year}`
        ),
      ];

  return [
    `${date}（${run.id}）`,
    "",
    "prompt:  ",
    `**${movies || run.input.movieIds.join(", ")}**`,
    "",
    "response:  ",
    ...response,
    "",
    `${run.config.model} / ${(run.durationMs / 1000).toFixed(1)}秒 / 入力 ${sumTokens("inputTokens")}・出力 ${sumTokens("outputTokens")} トークン`,
    "",
    "thoughts:",
    "",
    "- ",
    "",
    "---",
    "",
  ].join("\n");
}

// Newest first. Returns false when the file or its heading is missing.
export function addRun(file, run) {
  if (!existsSync(file)) return false;

  const content = readFileSync(file, "utf8");
  const start = content.indexOf(HEADING);
  if (start === -1) return false;

  const insertAt = start + HEADING.length;
  writeFileSync(
    file,
    `${content.slice(0, insertAt)}\n${formatRun(run)}${content.slice(insertAt)}`
  );
  return true;
}
