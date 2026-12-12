/* global console, process */
// Reads the output of `wrangler dev` and saves each RUN_LOG line.
// Workers cannot write local files, so this process does it for them.
import { appendFileSync, mkdirSync } from "node:fs";
import { createInterface } from "node:readline";

import { addRun } from "./promptResult.mjs";

const RUN_LOG_PREFIX = "RUN_LOG ";
const LOG_FILE = "logs/runs.jsonl";
const RESULT_FILE = "docs/prompt-result.md";

mkdirSync("logs", { recursive: true });

createInterface({ input: process.stdin }).on("line", (line) => {
  const start = line.indexOf(RUN_LOG_PREFIX);
  if (start === -1) {
    console.log(line);
    return;
  }

  const json = line.slice(start + RUN_LOG_PREFIX.length);
  try {
    const run = JSON.parse(json);
    appendFileSync(LOG_FILE, `${json}\n`);
    console.log(`Saved run ${run.id} to ${LOG_FILE}`);

    const isAdded = addRun(RESULT_FILE, run);
    console.log(
      isAdded
        ? `Added it to ${RESULT_FILE}`
        : `Could not add it to ${RESULT_FILE}`
    );
  } catch (err) {
    console.error("Could not save the run log:", err, line);
  }
});
