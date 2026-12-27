#!/usr/bin/env node
import { compareArchitectures, generateWorkload } from "./index.mjs";

const args = process.argv.slice(2);
const getArg = (flag, fallback) => {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] ? Number(args[idx + 1]) : fallback;
};

const seed = getArg("--seed", 77);
const userCount = getArg("--users", 12);
const maxRetries = getArg("--retries", 3);

const workload = generateWorkload({ seed, userCount });
const report = compareArchitectures(workload, { maxRetries, shardCount: 4 });
console.log(JSON.stringify(report.comparison, null, 2));
