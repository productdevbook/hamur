import { afterAll, beforeAll, expect, spyOn, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { createContext } from "./context.ts"
import { cloudflareBindings, cloudflareDts, unknownKindWarning } from "./typegen-cloudflare.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const REPO = join(import.meta.dir, "../../../..")
const SRC = join(REPO, "packages/hamur/src")
const apps: FakeApp[] = []
let dir: string

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "hamur-cf-types-"))
  const base = await Bun.file(join(REPO, "tsconfig/base.json")).json()
  await Bun.write(
    join(dir, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        ...base.compilerOptions,
        typeRoots: [join(REPO, "node_modules/@types")],
        paths: { hamur: [join(SRC, "index.ts")], "hamur/*": [join(SRC, "*/index.ts")] },
      },
      include: ["check.ts", "cloudflare.d.ts"],
    }),
  )
})

afterAll(async () => {
  await rm(dir, { recursive: true, force: true })
  for (const app of apps) await app.cleanup()
})

const scope = {
  kv_namespaces: [{ binding: "KV", id: "1" }],
  d1_databases: [{ binding: "DB", database_name: "d", database_id: "1" }],
  r2_buckets: [{ binding: "BUCKET", bucket_name: "b" }],
  durable_objects: { bindings: [{ name: "ROOM", class_name: "Room" }] },
  queues: { producers: [{ binding: "JOBS", queue: "jobs" }], consumers: [{ queue: "jobs" }] },
  services: [{ binding: "AUTH", service: "auth" }],
  vars: { GREETING: "hi", RETRIES: 3, DEBUG: false, LIMITS: { max: 1 }, TAGS: ["a"] },
  ai: { binding: "AI" },
  vectorize: [{ binding: "INDEX", index_name: "i" }],
  hyperdrive: [{ binding: "PG", id: "1" }],
}

test("every binding kind has a property, vars widened, exported Durable Objects bound by their derived name", () => {
  const { bindings, unknownKinds } = cloudflareBindings(scope, ["Room", "Counter"])
  expect(Object.fromEntries(bindings)).toEqual({
    GREETING: "string",
    RETRIES: "number",
    DEBUG: "boolean",
    LIMITS: `{ "max": number }`,
    TAGS: "Array<string>",
    KV: "HamurKVNamespace",
    DB: "HamurD1Database",
    BUCKET: "HamurR2Bucket",
    AUTH: "HamurFetcher",
    INDEX: "HamurVectorize",
    PG: "HamurHyperdrive",
    AI: "HamurAi",
    JOBS: "HamurQueue",
    ROOM: "HamurDurableObjectNamespace",
    COUNTER: "HamurDurableObjectNamespace",
  })
  expect(unknownKinds).toEqual([])
})

test("a kind Hamur does not type is unknown, named once however many bindings it has", () => {
  const { bindings, unknownKinds } = cloudflareBindings({
    analytics_engine_datasets: [{ binding: "A" }, { binding: "B" }],
    browser: { binding: "BROWSER" },
  })
  expect(Object.fromEntries(bindings)).toEqual({ A: "unknown", B: "unknown", BROWSER: "unknown" })
  expect(unknownKinds).toEqual(["analytics_engine_datasets", "browser"])
  expect(unknownKindWarning("browser")).toBe(
    `the wrangler config binds "browser", which Hamur does not type; its bindings are typed unknown on event.runtime.env`,
  )
})

async function typecheck(source: string): Promise<{ output: string; code: number }> {
  await Bun.write(join(dir, "cloudflare.d.ts"), cloudflareDts(cloudflareBindings(scope).bindings))
  await Bun.write(join(dir, "check.ts"), source)
  const proc = Bun.spawn([process.execPath, join(REPO, "node_modules/typescript/bin/tsc"), "--noEmit", "-p", dir], {
    cwd: dir,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, NO_COLOR: "1" },
  })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return { output: stdout + stderr, code }
}

test("the generated file types the bindings, and an unknown name is an error", async () => {
  const ok = await typecheck(`
import { defineHandler } from "hamur/server";

defineHandler({
  handler: async (_, { event }) => {
    await event.runtime.env.DB.prepare("select 1").first();
    await event.runtime.env.KV.get("k");
    const name: string = event.runtime.env.GREETING;
    // @ts-expect-error NOPE is not a binding
    event.runtime.env.NOPE;
    // @ts-expect-error KV.get takes a string key
    await event.runtime.env.KV.get(1);
    return name;
  },
});
`)
  expect(ok).toEqual({ output: "", code: 0 })
}, 60_000)

async function typegenApp(wrangler: string, cloudflare = ""): Promise<FakeApp> {
  const app = await createApp(
    { "app/pages/index.ts": `export default () => "home";`, "wrangler.toml": wrangler },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare"${cloudflare} }));`,
  )
  apps.push(app)
  await createContext({ rootDir: app.root })
  return app
}

test("typegen reads wrangler.toml and writes .hamur/types/cloudflare.d.ts, with one warning per unknown kind", async () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const app = await typegenApp(
      `[[kv_namespaces]]\nbinding = "KV"\nid = "1"\n\n[[analytics_engine_datasets]]\nbinding = "AE"\n\n[vars]\nGREETING = "hi"\n`,
    )
    const text = await Bun.file(join(app.root, ".hamur/types/cloudflare.d.ts")).text()
    expect(text).toContain(`"KV": HamurKVNamespace;`)
    expect(text).toContain(`"GREETING": string;`)
    expect(text).toContain(`"AE": unknown;`)
    expect(await Bun.file(join(app.root, ".hamur/types/hamur.d.ts")).text()).toContain(`path="./cloudflare.d.ts"`)
    expect(warn.mock.calls.map(([line]) => line)).toEqual([
      `[hamur] ${diagnostic("HAMUR_W1237", unknownKindWarning("analytics_engine_datasets"))}`,
    ])
  } finally {
    warn.mockRestore()
  }
})

test("cloudflare.env selects the bindings of that environment", async () => {
  const app = await typegenApp(
    `[[kv_namespaces]]\nbinding = "TOP"\nid = "1"\n\n[[env.staging.kv_namespaces]]\nbinding = "STAGING"\nid = "2"\n`,
    `, cloudflare: { env: "staging" }`,
  )
  const text = await Bun.file(join(app.root, ".hamur/types/cloudflare.d.ts")).text()
  expect(text).toContain(`"STAGING": HamurKVNamespace;`)
  expect(text).not.toContain(`"TOP"`)
})

test("another preset writes no cloudflare.d.ts", async () => {
  const app = await createApp(
    { "app/pages/index.ts": `export default () => "home";`, "wrangler.toml": `[vars]\nA = "1"\n` },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
  )
  apps.push(app)
  await createContext({ rootDir: app.root })
  expect(await Bun.file(join(app.root, ".hamur/types/cloudflare.d.ts")).exists()).toBe(false)
})
