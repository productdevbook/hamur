import { diagnostic } from "../shared/diagnostic-link.ts"
import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { createApp, freePort, type FakeApp } from "../../../../tests/utils/app.ts"
import { track } from "../../../../tests/utils/processes.ts"
import { findWorkerd, serveWorkerd } from "../../../../tests/utils/workerd.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { cliEnv } from "../../../../tests/utils/cli-env.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const OUTSIDE = diagnostic("HAMUR_E2427", "useEvent() was called outside a request")
const OFF = diagnostic(
  "HAMUR_E2428",
  "useEvent() needs the request context; set server.asyncContext: true in hamur.config.ts",
)
const MISSING = diagnostic(
  "HAMUR_E2429",
  "useEvent() needs AsyncLocalStorage, which this runtime does not provide; on cloudflare add the nodejs_compat compatibility flag",
)
const COUNT = 100
const CLI = join(import.meta.dir, "../../bin/hamur.ts")

const FILES: Record<string, string> = {
  "server/utils/user.ts": `import { useEvent } from "hamur/server";
const pause = () => new Promise((resolve) => setTimeout(resolve, Math.floor(Math.random() * 4)));
async function read() {
  await pause();
  return useEvent().url.pathname;
}
export async function currentPath() {
  await pause();
  return await read();
}
export function attempt() {
  try {
    useEvent();
    return "no error";
  } catch (error) {
    return error.message;
  }
}
export const probe = {};`,
  "plugin probe": `import { definePlugin } from "hamur/server";
import { attempt, probe } from "../utils/user.ts";
export default definePlugin(() => {
  probe.start = attempt();
  setTimeout(() => (probe.timer = attempt()), 1);
});`,
  "/api/who/:id": `import { currentPath } from "../utils/user.ts";
export default async (event) => ({ path: await currentPath(), own: event.url.pathname });`,
  "/api/outside": `import { attempt, probe } from "../utils/user.ts";
export default () => ({ start: probe.start, timer: probe.timer, now: attempt() });`,
  "server/cached.ts": `import { defineHandler, getCookie } from "hamur/server";
export const cached = defineHandler({ route: "/api/cached", method: "GET", cache: { maxAge: 60 }, handler: () => ({ cookie: getCookie("sid") ?? null }) });`,
  "app/pages/index.ts": `export default () => ${JSON.stringify(Array.from({ length: COUNT }, (_, i) => `<a href="/who/${i}">${i}</a>`).join(""))};`,
  "app/pages/who/[id].ts": `import { param, read } from "hamur/app";
import { whoMark } from "#server";
export const reads = { who: read(whoMark, { id: param("id") }) };
export default (params) => "<h1>" + params.id + "</h1>";`,
  "server/who.ts": `import { defineHandler, useEvent } from "hamur/server";
import { currentPath } from "./utils/user.ts";

export const whoMark = defineHandler({
  method: "GET",
  handler: async ({ id }) => ({ mark: (await currentPath()) === useEvent().url.pathname ? "ok-" + id : "bad-" + id }),
});`,
  "server/index.ts": `export { whoMark } from "./who.ts";
export { cached } from "./cached.ts";`,
}

/** Runs in the preset's own runtime: 100 concurrent requests through the entry's `fetch` (or its Node listener), then the outside, cached and switch probes. */
const DRIVER = `const mod = await import(process.env.ENTRY);
let call;
let close = () => {};
if (process.env.MODE === "listener") {
  const { createServer } = await import("node:http");
  const server = createServer(mod.default).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.on("listening", resolve));
  const origin = "http://127.0.0.1:" + server.address().port;
  call = (path, init) => fetch(origin + path, init);
  close = () => server.close();
} else if (process.env.ORIGIN) {
  call = (path, init) => fetch(process.env.ORIGIN + path, init);
} else {
  call = (path, init) => mod.default.fetch(new Request("http://localhost" + path, init));
}
const out = {};
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
if (process.env.PROBE === "off") {
  await (await call("/api/cached")).text();
  await settle();
  out.off = await (await call("/api/outside")).json();
} else {
  const rows = await Promise.all(Array.from({ length: ${COUNT} }, async (_, i) => {
    const body = await (await call("/api/who/" + i)).json();
    const data = await (await call("/who/" + i)).text();
    return body.path === "/api/who/" + i && body.own === body.path && data.includes("ok-" + i);
  }));
  out.good = rows.filter(Boolean).length;
  await settle();
  out.outside = await (await call("/api/outside")).json();
  out.cached = await (await call("/api/cached", { headers: { cookie: "sid=alice" } })).json();
}
close();
console.log(JSON.stringify(out));
process.exit(0);`

const OK = { good: COUNT, outside: { start: OUTSIDE, timer: OUTSIDE, now: "no error" }, cached: { cookie: null } }
const OFF_ANSWER = { off: { start: OFF, timer: OFF, now: OFF } }

const apps: FakeApp[] = []
afterAll(() => Promise.all(apps.map((app) => app.cleanup())))

async function built(preset: string, config = ""): Promise<string> {
  const app = await createApp(
    FILES,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}${config} }));`,
  )
  apps.push(app)
  const warn = console.warn
  console.warn = () => {}
  try {
    await build(await createContext({ rootDir: app.root }))
  } finally {
    console.warn = warn
  }
  await writeFile(join(app.root, "driver.mjs"), DRIVER)
  return app.root
}

async function drive(root: string, runtime: "bun" | "node", env: Record<string, string>): Promise<unknown> {
  const child = track(
    Bun.spawn([runtime, join(root, "driver.mjs")], {
      cwd: root,
      env: { ...process.env, ...env },
      stdout: "pipe",
      stderr: "pipe",
    }),
  )
  const [code, stdout, stderr] = await Promise.all([
    child.exited,
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ])
  if (code !== 0) throw new Error(`${runtime} driver exited ${code}:\n${stderr}`)
  return JSON.parse(stdout.trim().split("\n").at(-1)!)
}

const OFF_CONFIG = `, server: { asyncContext: false }`

describe("useEvent() through the request context on every preset", () => {
  for (const [preset, runtime, entry, mode] of [
    ["bun", "bun", ".output/server/index.mjs", "fetch"],
    ["node", "node", ".output/server/index.mjs", "fetch"],
    ["vercel", "node", ".vercel/output/functions/__hamur.func/index.mjs", "listener"],
    ["netlify", "bun", ".netlify/v1/functions/server/server.mjs", "fetch"],
    ["cloudflare", "bun", ".output/server/index.mjs", "fetch"],
  ] as const) {
    test(`${preset} on ${runtime}: ${COUNT} concurrent requests read their own event from a helper and a read; outside, cached and off probes`, async () => {
      const root = await built(preset)
      expect(await drive(root, runtime, { ENTRY: pathToFileURL(join(root, entry)).href, MODE: mode })).toEqual(OK)
      const off = await built(preset, OFF_CONFIG)
      expect(
        await drive(off, runtime, { ENTRY: pathToFileURL(join(off, entry)).href, MODE: mode, PROBE: "off" }),
      ).toEqual(OFF_ANSWER)
    }, 120_000)
  }

  test("node preset served by node .output/server/index.mjs over HTTP", async () => {
    const root = await built("node")
    const port = freePort()
    const server = track(
      Bun.spawn(["node", join(root, ".output/server/index.mjs")], {
        cwd: root,
        env: { ...process.env, PORT: String(port), HOST: "127.0.0.1" },
        stdout: "ignore",
        stderr: "ignore",
      }),
    )
    try {
      const origin = `http://127.0.0.1:${port}`
      for (
        let i = 0;
        i < 200 &&
        !(await fetch(origin, { method: "HEAD" }).then(
          () => true,
          () => false,
        ));
        i++
      )
        await Bun.sleep(25)
      expect(
        await drive(root, "node", {
          ENTRY: pathToFileURL(join(root, ".output/server/index.mjs")).href,
          ORIGIN: origin,
        }),
      ).toEqual(OK)
    } finally {
      server.kill()
      await server.exited
    }
  }, 120_000)

  test("static: the prerender's in-process requests each read their own event in the read", async () => {
    const root = await built("static")
    const dirs = await readdir(join(root, ".output/public/who"))
    expect(dirs).toHaveLength(COUNT)
    for (let i = 0; i < COUNT; i++)
      expect(await Bun.file(join(root, `.output/public/who/${i}/_payload.json`)).text()).toContain(`ok-${i}`)
  }, 120_000)

  test("hamur dev: the dev worker runs each request in the request context", async () => {
    const root = await built("bun")
    const port = freePort()
    const dev = track(
      Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(port)], {
        env: cliEnv(),
        cwd: root,
        stdin: "ignore",
        stdout: "pipe",
        stderr: "pipe",
      }),
    )
    let output = ""
    const decoder = new TextDecoder()
    for (const stream of [dev.stdout, dev.stderr]) {
      void (async () => {
        for await (const chunk of stream) output += decoder.decode(chunk)
      })()
    }
    try {
      for (let i = 0; i < 400 && !output.includes("Local:"); i++) await Bun.sleep(50)
      expect(
        await drive(root, "bun", {
          ENTRY: pathToFileURL(join(root, ".output/server/index.mjs")).href,
          ORIGIN: `http://localhost:${port}`,
        }),
      ).toEqual(OK)
    } finally {
      dev.kill("SIGTERM")
      await dev.exited
    }
  }, 120_000)
})

// workerd cancels the timers a request started once that request has answered, so the timer probe never runs there
const ON_WORKERS = { ...OK, outside: { start: OUTSIDE, now: "no error" } }

describe.skipIf(!findWorkerd())("cloudflare in workerd", () => {
  let root: string
  beforeAll(async () => {
    root = await built("cloudflare")
  }, 120_000)

  test("with nodejs_compat every request reads its own event", async () => {
    const served = await serveWorkerd(root)
    try {
      expect(
        await drive(root, "bun", {
          ENTRY: pathToFileURL(join(root, ".output/server/index.mjs")).href,
          ORIGIN: served.origin,
        }),
      ).toEqual(ON_WORKERS)
    } finally {
      await served.stop()
    }
  }, 60_000)

  test("without nodejs_compat useEvent() names the flag", async () => {
    const file = join(root, ".output/wrangler.json")
    const wrangler = await Bun.file(file).json()
    // nodejs_compat is on by default from compatibility date 2026-08-04, so an older date is needed to run without it
    await Bun.write(file, JSON.stringify({ ...wrangler, compatibility_date: "2025-01-01", compatibility_flags: [] }))
    const served = await serveWorkerd(root)
    try {
      await (await fetch(`${served.origin}/api/cached`)).text()
      await Bun.sleep(20)
      expect(await (await fetch(`${served.origin}/api/outside`)).json()).toEqual({ start: MISSING, now: MISSING })
    } finally {
      await served.stop()
      await Bun.write(file, JSON.stringify(wrangler))
    }
  }, 60_000)
})
