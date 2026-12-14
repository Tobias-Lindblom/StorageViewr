import { spawn, type ChildProcess } from "node:child_process";
import path from "node:path";
import { MongoMemoryReplSet } from "mongodb-memory-server";

async function main() {
  const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
  const production = process.env.E2E_PRODUCTION === "1";
  const env = { ...process.env, APP_URL: "http://127.0.0.1:3100", NEXT_DIST_DIR: ".next-e2e",
    MONGODB_URI: mongo.getUri(), MONGODB_DB: "storageviewr-e2e", REGISTRATION_ENABLED: "true",
    STORAGEVIEWR_OWNED_TEST_DB: "1", VERCEL_ENV: "preview", // Production runtime, isolated non-indexable test deployment.
    SENTRY_DSN: "", NEXT_PUBLIC_SENTRY_DSN: "", SENTRY_AUTH_TOKEN: "",
  };
  let app: ChildProcess | undefined;
  let stopping = false;
  async function stop() {
    if (stopping) return;
    stopping = true;
    app?.kill();
    await mongo.stop();
  }
  process.once("SIGINT", () => void stop());
  process.once("SIGTERM", () => void stop());
  function run(args: string[]) {
    app = spawn(process.execPath, [path.join(process.cwd(), "node_modules/next/dist/bin/next"), ...args], { stdio: "inherit", env });
    return new Promise<number>(resolve => {
      app!.once("exit", code => resolve(code ?? 0));
      app!.once("error", () => resolve(1));
    });
  }
  try {
    // Match deployment prerequisites in the owned temporary database; never rely on autoIndex.
    app = spawn(process.execPath,["--conditions=react-server","--import","tsx","scripts/create-indexes.ts"],{stdio:"inherit",env});
    const indexed = await new Promise<number>(resolve=>{app!.once("exit",code=>resolve(code ?? 1));app!.once("error",()=>resolve(1));});
    if (indexed !== 0 || stopping) { process.exitCode = indexed || 1; return; }
    app = spawn(process.execPath,["--conditions=react-server","--import","tsx","scripts/seed-interaction-users.ts"],{stdio:"inherit",env});
    const seeded = await new Promise<number>(resolve=>{app!.once("exit",code=>resolve(code ?? 1));app!.once("error",()=>resolve(1));});
    if (seeded !== 0 || stopping) { process.exitCode = seeded || 1; return; }
    if (production) {
      const built = await run(["build"]);
      if (built !== 0 || stopping) { process.exitCode = built || 1; return; }
    }
    process.exitCode = await run([production ? "start" : "dev", "--hostname", "127.0.0.1", "--port", "3100"]);
  } finally { await stop(); }
}
void main();
