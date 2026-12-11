/* eslint-disable @typescript-eslint/no-require-imports -- Node --require preload must run before the ESM/tsx loader. */
/** Isolated diagnostic only. Never load from an application server or a production database. */
const path = require("node:path");
if (!require("node:worker_threads").isMainThread) return;
if (process.env.PERFORMANCE_HTTP === "1" || !process.argv.some(arg=>path.resolve(arg) === path.resolve(__dirname,"performance-baseline.ts"))) throw new Error("Legacy runtime is restricted to the synthetic in-process benchmark");
const root = path.resolve(__dirname,"..");
const legacy = require(path.join(root,"test-results/performance-runtime/node_modules/mongoose"));
const driver = require(require.resolve("mongodb/package.json",{paths:[path.join(root,"test-results/performance-runtime/node_modules/mongoose")]}));
if (driver.version !== "7.8.0") throw new Error("Unexpected diagnostic driver");
if (legacy.version !== "9.12.2") throw new Error("Unexpected diagnostic runtime");
const current = require.resolve("mongoose",{paths:[root]});
require(current);
require.cache[current].exports = legacy;
