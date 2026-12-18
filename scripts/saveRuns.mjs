/* global console, process */
// Reads the output of `wrangler dev` and saves each RUN_LOG line to a file.
// Workers cannot write local files, so this Node process does it for them.
import { appendFileSync, mkdirSync } from "node:fs";
import { createInterface } from "node:readline";

// same text as in server/utils/runLog.ts
const RUN_LOG_PREFIX = "RUN_LOG ";
const LOG_FILE = "logs/runs-v2.jsonl";

mkdirSync("logs", { recursive: true });

createInterface({ input: process.stdin }).on("line", (line) => {
  const start = line.indexOf(RUN_LOG_PREFIX);

  // not a run log: show it in the terminal as usual
  if (start === -1) {
    console.log(line);
    return;
  }

  const json = line.slice(start + RUN_LOG_PREFIX.length);
  try {
    const run = JSON.parse(json); // throws if the line is broken
    appendFileSync(LOG_FILE, `${json}\n`);
    console.log(`Saved run ${run.id} to ${LOG_FILE}`);
  } catch (err) {
    console.error("Could not save the run log:", err, line);
  }
});
