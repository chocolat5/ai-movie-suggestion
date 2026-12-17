/* global console, process */
// One-time import: copies the ◯/×/- marks and thoughts already written in
// docs/prompt-result-v2.md into logs/grades.json, so the run viewer shows them.
//
//   node scripts/importGrades.mjs [path/to/prompt-result-v2.md]
//
// Runs that already have a grade in logs/grades.json keep their marks and thoughts;
// only their tags are filled in from the "種類:" line, and only when they have none yet.
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";

const MD_FILE = process.argv[2] ?? "docs/prompt-result-v2.md";
const RUNS_FILE = "logs/runs.jsonl";
const GRADES_FILE = "logs/grades.json";
const MARKER = "<!-- runs: new ones are added below this line -->";
const MARKS = { "◯": "o", "○": "o", 〇: "o", "×": "x", "-": "-" };

const runs = new Map(
  readFileSync(RUNS_FILE, "utf8")
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line))
    .map((run) => [run.id, run])
);
const grades = existsSync(GRADES_FILE)
  ? JSON.parse(readFileSync(GRADES_FILE, "utf8"))
  : {};

const md = readFileSync(MD_FILE, "utf8");
const markerAt = md.indexOf(MARKER);
if (markerAt === -1) {
  console.error(`No "${MARKER}" line in ${MD_FILE}`);
  process.exit(1);
}

let imported = 0;
for (const block of md.slice(markerAt + MARKER.length).split(/\n---\n/)) {
  const runId = block.match(/（([0-9a-f]{8})）/)?.[1];
  if (!runId) continue;

  // "種類: 当てっこ, 1本" → ["当てっこ", "1本"]
  const tags = [
    ...new Set(
      (block.match(/^種類:[ \t]*(.*)$/m)?.[1] ?? "")
        .split(/[,、]/)
        .map((tag) => tag.trim())
        .filter(Boolean)
    ),
  ];

  const run = runs.get(runId);
  if (!run) {
    console.warn(`skip ${runId}: not in ${RUNS_FILE}`);
    continue;
  }
  if (grades[runId]) {
    if (tags.length > 0 && grades[runId].tags.length === 0) {
      grades[runId].tags = tags;
      grades[runId].updatedAt = new Date().toISOString();
      imported++;
      console.log(`added tags to ${runId}: ${tags.join(", ")}`);
    } else {
      console.warn(`skip ${runId}: already in ${GRADES_FILE}`);
    }
    continue;
  }

  // lines like "- （◯） Tropic Thunder 2008 — 88% match", in the same order as run.cards
  const markLines = [...block.matchAll(/^- （(.?)） (.+) — \d+% match$/gm)];
  const cards = run.cards ?? [];
  if (markLines.length !== cards.length) {
    console.warn(
      `skip ${runId}: ${markLines.length} marks for ${cards.length} cards`
    );
    continue;
  }
  const mismatch = markLines.findIndex(
    ([, , titleYear], i) => titleYear !== `${cards[i].title} ${cards[i].year}`
  );
  if (mismatch !== -1) {
    console.warn(
      `skip ${runId}: "${markLines[mismatch][2]}" does not match card ${mismatch + 1}`
    );
    continue;
  }

  // everything after "thoughts:", without the empty "- " placeholder
  const thoughtsAt = block.indexOf("thoughts:");
  const thoughts =
    thoughtsAt === -1
      ? ""
      : block
          .slice(thoughtsAt + "thoughts:".length)
          .split("\n")
          .map((line) => line.trimEnd())
          .filter((line) => line && line !== "-")
          .join("\n");

  grades[runId] = {
    marks: markLines.map(([, mark]) => MARKS[mark] ?? null),
    thoughts,
    tags,
    updatedAt: new Date().toISOString(),
  };
  imported++;
  console.log(`imported ${runId}`);
}

const temp = `${GRADES_FILE}.tmp`;
writeFileSync(temp, `${JSON.stringify(grades, null, 2)}\n`);
renameSync(temp, GRADES_FILE);
console.log(`${imported} runs imported or updated in ${GRADES_FILE}`);
