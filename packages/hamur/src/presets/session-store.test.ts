import { afterEach, expect, test } from "bun:test"
import { mkdtemp, readdir, rm, stat } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { fsDriver, SWEEP_MAX } from "../server/storage/drivers/fs.ts"
import { createApp, serveOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const OPTIONS = `{ password: "a-password-that-is-32-chars-long", maxAge: 600, storage: "session" }`
const files = {
  "app/pages/index.ts": `export default () => "home";`,
  "/api/login": `import { sendRedirect, useSession } from "hamur/server";
export default async (event) => {
  await (await useSession(event, ${OPTIONS})).regenerate({ data: { user: "ada" } });
  return sendRedirect(event, "/api/me");
};`,
  "/api/me": `import { useSession } from "hamur/server";
export default async (event) => ({ user: (await useSession(event, ${OPTIONS})).data.user ?? null });`,
}

const apps: FakeApp[] = []
const stops: Array<() => Promise<void>> = []
afterEach(async () => {
  await Promise.all(stops.splice(0).map((stop) => stop()))
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

async function built(preset: string, extra: Record<string, string> = {}, config = ""): Promise<FakeApp> {
  const app = await createApp(
    { ...files, ...extra },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${preset}"${config} }));`,
  )
  apps.push(app)
  await build(await createContext({ rootDir: app.root }))
  return app
}

const LOGIN_THEN_ME = `const login = await fetchIt("/api/login");
const cookie = (login.headers.getSetCookie()[0] ?? "").split(";")[0];
const me = await fetchIt("/api/me", { headers: { cookie } });
process.stdout.write(JSON.stringify({ login: login.status, me: me.status, body: await me.text() }));`

async function loggedInOnBun(): Promise<{ dir: string; stored: string[] }> {
  const app = await built("bun")
  const served = await serveOutput(app.root, "bun")
  stops.push(served.stop)
  const login = await fetch(`${served.origin}/api/login`, { redirect: "manual" })
  expect(login.status).toBe(302)
  const cookie = login.headers.getSetCookie()[0]!.split(";")[0]!
  expect(await (await fetch(`${served.origin}/api/me`, { headers: { cookie } })).json()).toEqual({ user: "ada" })
  const stored = (await readdir(join(app.root, ".data/sessions"), { recursive: true })).filter((file) =>
    file.endsWith(".data"),
  )
  return { dir: join(app.root, ".data/sessions"), stored }
}

test("on the bun preset the session mount defaults to fs at .data/sessions beside .output", async () => {
  expect((await loggedInOnBun()).stored).toHaveLength(1)
}, 90_000)

test.skipIf(process.platform === "win32")(
  "the default session mount writes 0600 files in a 0700 directory (skipped on Windows: POSIX file modes)",
  async () => {
    const { dir, stored } = await loggedInOnBun()
    expect((await stat(join(dir, stored[0]!))).mode & 0o777).toBe(0o600)
    expect((await stat(dir)).mode & 0o777).toBe(0o700)
  },
  90_000,
)

test.skipIf(process.platform === "win32")(
  "the private fs store writes 0700 directories and 0600 files (skipped on Windows: POSIX file modes)",
  async () => {
    const dir = await mkdtemp(join(tmpdir(), "hamur-sessions-"))
    stops.push(() => rm(dir, { recursive: true, force: true }))
    const sessions = fsDriver({ base: join(dir, "private") }, "session", { private: true, sweepEveryMs: 60_000 })
    await sessions.setItem("hamur-session:a", new Uint8Array([1]), Date.now() + 60_000)
    expect((await stat(join(dir, "private"))).mode & 0o777).toBe(0o700)
    expect((await stat(join(dir, "private/hamur-session"))).mode & 0o777).toBe(0o700)
    expect((await stat(join(dir, "private/hamur-session/a.data"))).mode & 0o777).toBe(0o600)
    await sessions.dispose?.()
  },
)

test("the private fs store sweeps at most SWEEP_MAX expired files at a time", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-sessions-"))
  stops.push(() => rm(dir, { recursive: true, force: true }))
  const base = join(dir, "sessions")
  const plain = fsDriver({ base })
  const past = Date.now() - 1000
  const bytes = new Uint8Array([1])
  for (let i = 0; i < SWEEP_MAX + 5; i++) await plain.setItem(`s:old${i}`, bytes, past)
  await plain.setItem("s:live", bytes, Date.now() + 60_000)
  await plain.setItem("s:forever", bytes)
  const files = async () => (await readdir(join(base, "s"))).filter((file) => file.endsWith(".data")).length
  expect(await files()).toBe(SWEEP_MAX + 7)
  const swept = fsDriver({ base }, "session", { private: true, sweepEveryMs: 60_000 })
  await swept.dispose?.()
  expect(await files()).toBe(7)
  const again = fsDriver({ base }, "session", { private: true, sweepEveryMs: 60_000 })
  await again.dispose?.()
  expect(await files()).toBe(2)
  expect(await again.getKeys("s")).toEqual(["s:forever", "s:live"])
}, 30_000)

test("on vercel the prerender has the fs default, and a served storage session without storage.session fails at the call with the preset's message", async () => {
  const app = await built("vercel", {}, `, prerender: { routes: ["/api/me"] }`)
  expect(await Bun.file(join(app.root, ".vercel/output/static/api/me")).json()).toEqual({ user: null })
  const func = join(app.root, ".vercel/output/functions/__hamur.func/index.mjs")
  const script = `import { createServer } from "node:http";
const { default: handler } = await import(${JSON.stringify(pathToFileURL(func).href)});
const server = createServer(handler).listen(0, "127.0.0.1", async () => {
  const fetchIt = (path, init) => fetch("http://127.0.0.1:" + server.address().port + path, { redirect: "manual", ...init });
  ${LOGIN_THEN_ME}
  server.close();
});`
  const child = Bun.spawn(["node", "--input-type=module", "-e", script], { stdout: "pipe", stderr: "pipe" })
  const [out, err, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ])
  expect(code).toBe(0)
  expect(JSON.parse(out).login).toBe(500)
  expect(err).toContain(
    'useSession storage \\"session\\" is not mounted; set storage.session (the vercel preset has no default)',
  )
}, 90_000)

const WORKER = (kv: boolean) => `import { registerHooks } from "node:module";
registerHooks({ resolve: (specifier, context, next) => (specifier === "cloudflare:workers" ? { url: "data:text/javascript,export const env = globalThis.__env;", shortCircuit: true } : next(specifier, context)) });
const values = new Map();
const namespace = {
  get: async (key) => (values.has(key) ? values.get(key).slice().buffer : null),
  put: async (key, value) => void values.set(key, new Uint8Array(ArrayBuffer.isView(value) ? value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength) : value)),
  delete: async (key) => void values.delete(key),
  list: async ({ prefix = "" } = {}) => ({ keys: [...values.keys()].filter((key) => key.startsWith(prefix)).map((name) => ({ name })), list_complete: true }),
};
globalThis.__env = ${kv ? "{ SESSION: namespace }" : "{}"};
const worker = (await import("./.output/server/index.mjs")).default;
const fetchIt = (path, init) => worker.fetch(new Request("http://x" + path, init), globalThis.__env, { waitUntil() {} });
${LOGIN_THEN_ME.replace("process.stdout.write(JSON.stringify({", "process.stdout.write(JSON.stringify({ keys: [...values.keys()].length, ")}`

async function runWorker(app: FakeApp, kv: boolean) {
  await app.write("run.mjs", WORKER(kv))
  const child = Bun.spawn(["node", join(app.root, "run.mjs")], { cwd: app.root, stdout: "pipe", stderr: "pipe" })
  const [out, err, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ])
  expect(code).toBe(0)
  return { result: JSON.parse(out) as { keys: number; login: number; me: number; body: string }, err }
}

test("the cloudflare build reads the SESSION binding from the app's wrangler config, and without it the call names the entry to add", async () => {
  const declared = await built("cloudflare", {
    "wrangler.json": JSON.stringify({ kv_namespaces: [{ binding: "SESSION", id: "abc" }] }),
  })
  const { result } = await runWorker(declared, true)
  expect(result).toEqual({ keys: 1, login: 302, me: 200, body: JSON.stringify({ user: "ada" }) })
  const missing = await built("cloudflare")
  const { result: failed, err } = await runWorker(missing, false)
  expect(failed.login).toBe(500)
  expect(err).toContain(
    `msg: 'HAMUR_E2284 useSession storage "session" is not mounted; add a kv_namespaces entry with binding "SESSION" to the wrangler config, or set storage.session; see https://server.hamur.dev/errors/HAMUR_E2284'`,
  )
}, 90_000)
