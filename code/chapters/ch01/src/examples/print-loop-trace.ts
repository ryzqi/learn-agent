import { runLoopTrace } from "./loop-trace.js";

const trace = await runLoopTrace(!process.argv.includes("--deny"));
console.log(trace.join("\n"));
