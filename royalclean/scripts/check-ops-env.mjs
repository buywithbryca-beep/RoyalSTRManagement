import { loadEnv } from "vite";
import { inspectOpsBuildConfiguration } from "./ops-build-config.mjs";

const mode = process.argv[2] || "production";
const result = inspectOpsBuildConfiguration(loadEnv(mode, process.cwd(), "VITE_"));
if (!result.ok) {
  console.error("RoyalClean OPS configuration preflight failed:");
  for (const error of result.errors) console.error(`  ${error}`);
  process.exitCode = 1;
} else {
  console.log(`RoyalClean OPS preflight: ${result.publicInputs}; disconnected practice mode.`);
}
