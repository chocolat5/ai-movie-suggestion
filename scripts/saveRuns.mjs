/* global console, process */
// Reads the output of `wrangler dev` and saves each RUN_LOG line.
// Workers cannot write local files, so this process does it for them.
// Grading happens in the run viewer (eval.html), which saves to logs/grades.json.
import { appendFileSync, mkdirSync } from "node:fs";
import { createInterface } from "node:readline";

const RUN_LOG_PREFIX = "RUN_LOG ";
const LOG_FILE = "logs/runs.jsonl";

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
  } catch (err) {
    console.error("Could not save the run log:", err, line);
  }
});
