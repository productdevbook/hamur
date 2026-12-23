import { afterAll, beforeAll, describe, expect, spyOn, test } from "bun:test"
import { lstat, readdir, realpath } from "node:fs/promises"
import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { createApp, publicDotfiles, type FakeApp } from "../../../../tests/utils/app.ts"
import { posix } from "../../../../tests/utils/paths.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { edgeOneRoutes } from "./edgeone-output.ts"
import { functionHeaderWarnings, vercelRoutes, vercelSource, VERCEL_RUNTIME } from "./vercel-output.ts"
import serve, { isrRequest, isrRevalidator } from "./vercel.ts"
import { notePlatformKept, setCdnPurge, setIsrRevalidator } from "../server/cache.ts"
import { createEvent, eventInternals } from "../server/event.ts"
import { setDraftBypass } from "../server/draft-mode.ts"
import { isrPatterns, vercelIsrRoutes } from "./vercel-isr.ts"
import { createFileAccess, setFileAccess } from "../server/file-access.ts"
import { setAppRouteRules } from "../server/route-rules.ts"
import { createRouteRules } from "../shared/route-rules.ts"
import { resolveCsp, SECURITY_HEADERS } from "../config/defaults.ts"
import type { HamurContext } from "../build/context.ts"
import type { PrerenderedPage } from "../build/prerender.ts"
import type { RouteRule } from "../config/types.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

/** Runs `run` with the environment of the prerender functions. */
async function inIsrFunction<T>(run: () => Promise<T>): Promise<T> {
  process.env.HAMUR_VERCEL_ISR = "1"
  try {
    return await run()
  } finally {
    delete process.env.HAMUR_VERCEL_ISR
  }
}

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const routeRules = {
  "/about": { prerender: true },
  "/blog/**": { headers: { "x-section": "blog", "x-level": "1" } },
  "/blog/featured": { headers: { "x-level": "2" }, noindex: true },
  "/old/**": { redirect: "/new/**" },
  "/old/special": { redirect: { to: "/special", status: 301 } },
}

describe("the vercel preset output", () => {
  let app: FakeApp
  let out: string
  let config: { version: number; routes: Array<Record<string, any>> }

  beforeAll(async () => {
    app = await createApp(
      {
        "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
        "app/pages/about.ts": `export default () => "<h1>about</h1>";`,
        "public/robots.txt": "User-agent: *\n",
        "public/.env": "SECRET=1",
        "public/.git/config": "[core]",
        "public/a/.hidden": "x",
        "public/.well-known/security.txt": "Contact: mailto:a@example.com\n",
        "/api/hello": `export default () => ({ hello: "world" });`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "vercel", routeRules: ${JSON.stringify(routeRules)} }));`,
    )
    await build(await createContext({ rootDir: app.root }))
    out = join(app.root, ".vercel/output")
    config = await Bun.file(join(out, "config.json")).json()
  })

  afterAll(() => app.cleanup())

  test("static/ has public files, client assets and prerendered pages", async () => {
    expect(await Bun.file(join(out, "static/robots.txt")).text()).toBe("User-agent: *\n")
    expect(await Bun.file(join(out, "static/about/index.html")).text()).toContain("<h1>about</h1>")
    expect((await readdir(join(out, "static/_hamur"))).some((file) => file.endsWith(".js"))).toBe(true)
  })

  test("static/ has no public/ dotfile except below .well-known/", async () => {
    expect(await publicDotfiles(join(out, "static"))).toEqual([])
    expect(await Bun.file(join(out, "static/.well-known/security.txt")).exists()).toBe(true)
  })

  test("functions/__hamur.func is a Node function with the server bundle", async () => {
    const func = join(out, "functions/__hamur.func")
    expect(await Bun.file(join(func, ".vc-config.json")).json()).toEqual({
      runtime: VERCEL_RUNTIME,
      handler: "index.mjs",
      launcherType: "Nodejs",
      shouldAddHelpers: false,
      supportsResponseStreaming: true,
    })
    expect(await Bun.file(join(func, "package.json")).json()).toEqual({ type: "module" })
    expect(await Bun.file(join(func, "index.mjs")).exists()).toBe(true)
    const sources = await readdir(func, { recursive: true })
    expect(sources.filter((file) => file.endsWith(".map"))).toEqual([])
    const script = `import { createServer } from "node:http";
const { default: handler } = await import(${JSON.stringify(pathToFileURL(join(func, "index.mjs")).href)});
const server = createServer(handler).listen(0, "127.0.0.1", async () => {
  const response = await fetch("http://127.0.0.1:" + server.address().port + "/api/hello");
  console.log(typeof handler, response.status, await response.text());
  server.close();
});`
    const child = Bun.spawn(["node", "--input-type=module", "-e", script], { stdout: "pipe", stderr: "pipe" })
    const [stdout, stderr] = [await new Response(child.stdout).text(), await new Response(child.stderr).text()]
    expect(await child.exited).toBe(0)
    expect(stderr).toBe("")
    expect(stdout.trim()).toBe('function 200 {"hello":"world"}')
  })

  test("config.json is version 3: security headers, immutable assets, rule headers, files, then the function; redirects stay with the function", () => {
    expect(config.version).toBe(3)
    expect(config.routes).toEqual([
      {
        src: "^/.*$",
        caseSensitive: true,
        headers: {
          "x-content-type-options": "nosniff",
          "referrer-policy": "strict-origin-when-cross-origin",
          "x-frame-options": "SAMEORIGIN",
        },
        continue: true,
      },
      {
        src: expect.stringMatching(/^\^\/_hamur\//),
        caseSensitive: true,
        headers: { "cache-control": "public, max-age=31536000, immutable" },
        continue: true,
      },
      {
        src: "^/blog(?:/(.*))?$",
        caseSensitive: true,
        headers: { "x-section": "blog", "x-level": "1" },
        continue: true,
      },
      {
        src: vercelSource("/_version.json"),
        caseSensitive: true,
        headers: { "cache-control": "no-cache" },
        continue: true,
      },
      {
        src: "^/blog/featured/?$",
        caseSensitive: true,
        headers: { "x-level": "2", "x-robots-tag": "noindex" },
        continue: true,
      },
      { handle: "filesystem" },
      { src: "^/.*$", caseSensitive: true, dest: "/__hamur" },
    ])
  })

  test("no route has a location header, and the function answers redirect rules keeping the query", async () => {
    expect(config.routes.filter((route) => route.headers && "location" in route.headers)).toEqual([])
    const func = join(app.root, ".vercel/output/functions/__hamur.func/index.mjs")
    const script = `import { createServer } from "node:http";
const { default: handler } = await import(${JSON.stringify(pathToFileURL(func).href)});
const server = createServer(handler).listen(0, "127.0.0.1", async () => {
  const base = "http://127.0.0.1:" + server.address().port;
  const seen = async (path) => { const response = await fetch(base + path, { redirect: "manual" }); return [response.status, response.headers.get("location")]; };
  console.log(JSON.stringify([await seen("/old/x?a=1"), await seen("/old/special?b=2"), await seen("/old")]));
  server.close();
});`
    const child = Bun.spawn(["node", "--input-type=module", "-e", script], { stdout: "pipe", stderr: "pipe" })
    const [stdout, stderr] = [await new Response(child.stdout).text(), await new Response(child.stderr).text()]
    expect(await child.exited).toBe(0)
    expect(stderr).toBe("")
    expect(JSON.parse(stdout)).toEqual([
      [307, "/new/x?a=1"],
      [301, "/special"],
      [307, "/new"],
    ])
  })

  test("route sources match what the route rules match", () => {
    const matches = (pattern: string, path: string, base?: string) => new RegExp(vercelSource(pattern, base)).test(path)
    expect(matches("/blog/**", "/blog")).toBe(true)
    expect(matches("/blog/**", "/blog/a/b")).toBe(true)
    expect(matches("/blog/**", "/blogger")).toBe(false)
    expect(matches("/api/*", "/api/x")).toBe(true)
    expect(matches("/api/*", "/api/x/y")).toBe(false)
    expect(matches("/about", "/about/")).toBe(true)
    expect(matches("/a.b", "/axb")).toBe(false)
    expect(matches("/", "/")).toBe(true)
    expect(matches("/docs", "/app/docs", "/app/")).toBe(true)
    expect(matches("/docs", "/docs", "/app/")).toBe(false)
    expect(new RegExp(config.routes[1]!.src).test("/_hamur/client-entry-1a2b3c4d.js")).toBe(true)
  })
})

describe("the vercel entry's waitUntil", () => {
  let app: FakeApp
  let func: string

  beforeAll(async () => {
    app = await createApp(
      {
        "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
        "plugin after": `export default (server) => {
  globalThis.__after = 0;
  server.hooks.hook("afterResponse", (event) => { globalThis.__after++; event.waitUntil(Promise.resolve("after")); });
};`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "vercel", routeRules: { "/": { swr: 1 } } }));`,
    )
    await build(await createContext({ rootDir: app.root }))
    func = join(app.root, ".vercel/output/functions/__hamur.func/index.mjs")
  })

  afterAll(() => app.cleanup())

  async function run(body: string): Promise<any> {
    const script = `import { createServer } from "node:http";
const { default: handler } = await import(${JSON.stringify(pathToFileURL(func).href)});
const server = createServer(handler).listen(0, "127.0.0.1", async () => {
  const url = "http://127.0.0.1:" + server.address().port + "/";
  const get = async () => { const response = await fetch(url); await response.text(); return response.status; };
  const out = {};
  ${body}
  console.log(JSON.stringify(out));
  server.close();
});`
    const child = Bun.spawn(["node", "--input-type=module", "-e", script], { stdout: "pipe", stderr: "pipe" })
    const [stdout, stderr] = [await new Response(child.stdout).text(), await new Response(child.stderr).text()]
    expect(await child.exited).toBe(0)
    expect(stderr).toBe("")
    return JSON.parse(stdout)
  }

  test("a stale swr refresh and an afterResponse promise go to the request context's waitUntil, per request", async () => {
    const out = await run(`
      const a = [], b = [];
      const context = Symbol.for("@vercel/request-context");
      globalThis[context] = { get: () => ({ waitUntil: (p) => a.push(p) }) };
      out.first = await get();
      await new Promise((r) => setTimeout(r, 1100));
      out.stale = await get();
      await new Promise((r) => setTimeout(r, 50));
      out.a = a.length;
      globalThis[context] = { get: () => ({ waitUntil: (p) => b.push(p) }) };
      out.second = await get();
      await new Promise((r) => setTimeout(r, 50));
      out.b = b.length;
      out.aAfter = a.length;
    `)
    expect([out.first, out.stale, out.second]).toEqual([200, 200, 200])
    expect(out.a).toBeGreaterThanOrEqual(3)
    expect(out.b).toBeGreaterThanOrEqual(1)
    expect(out.aAfter).toBe(out.a)
  })

  test("without the request context the function still answers 200", async () => {
    const out = await run(`out.status = await get();`)
    expect(out.status).toBe(200)
  })
})

describe("the vercel function flushes spans through the request context's waitUntil", () => {
  let app: FakeApp

  beforeAll(async () => {
    app = await createApp(
      {
        "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
        "/api/slow": `import { useStorage } from "hamur/server";
export default async () => {
  await useStorage("data").getItem("k");
  let step = 0;
  return new Response(new ReadableStream({
    async pull(controller) {
      if (step++ === 0) return controller.enqueue(new TextEncoder().encode("a"));
      await new Promise((resolve) => setTimeout(resolve, 30));
      controller.enqueue(new TextEncoder().encode("b"));
      controller.close();
    },
  }));
};`,
        "plugin spans": `export default (server) => {
  globalThis.__spans = [];
  server.addSpanExporter({ export: async (spans) => void globalThis.__spans.push(...spans.map((span) => span.name)) });
};`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "vercel", server: { tracing: { sample: 1, otlp: false } } }));`,
    )
    await build(await createContext({ rootDir: app.root }))
  })

  afterAll(() => app.cleanup())

  test("the response resolves before the exporter is called; the promise waitUntil got resolves after it has the request's spans", async () => {
    const func = join(app.root, ".vercel/output/functions/__hamur.func/index.mjs")
    const script = `import { createServer } from "node:http";
const { default: handler } = await import(${JSON.stringify(pathToFileURL(func).href)});
const waited = [];
globalThis[Symbol.for("@vercel/request-context")] = { get: () => ({ waitUntil: (p) => waited.push(p) }) };
const server = createServer(handler).listen(0, "127.0.0.1", async () => {
  const response = await fetch("http://127.0.0.1:" + server.address().port + "/api/slow");
  const out = { before: [...globalThis.__spans], waited: waited.length };
  out.body = await response.text();
  await Promise.all(waited);
  out.after = [...globalThis.__spans].sort();
  console.log(JSON.stringify(out));
  server.close();
});`
    const child = Bun.spawn(["node", "--input-type=module", "-e", script], { stdout: "pipe", stderr: "pipe" })
    const [stdout, stderr] = [await new Response(child.stdout).text(), await new Response(child.stderr).text()]
    expect(await child.exited).toBe(0)
    expect(
      stderr
        .trim()
        .split("\n")
        .map((line) => (JSON.parse(line) as { msg: string }).msg),
    ).toEqual([diagnostic("HAMUR_W2033", 'storage "data" is in memory on vercel; configure storage.data')])
    expect(JSON.parse(stdout)).toEqual({
      before: [],
      waited: expect.any(Number),
      body: "ab",
      after: [
        "GET /api/slow",
        "function handlers/route_api_slow.ts#route_api_slow",
        "handler /api/slow",
        "storage.getItem data",
      ],
    })
    expect(JSON.parse(stdout).waited).toBeGreaterThan(0)
  })
})

describe("vercel.functions and the client address", () => {
  const files = {
    "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
    "/api/ip": `import { getRequestIP } from "hamur/server";
export default (event) => ({ ip: getRequestIP(event) ?? null });`,
  }

  async function builtWith(extra: string): Promise<FakeApp> {
    const app = await createApp(
      files,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "vercel"${extra} }));`,
    )
    try {
      await build(await createContext({ rootDir: app.root }))
    } catch (error) {
      await app.cleanup()
      throw error
    }
    return app
  }

  test("is merged into .vc-config.json; the preset's own keys keep their values", async () => {
    const app = await builtWith(
      `, vercel: { functions: { maxDuration: 800, regions: ["fra1"], runtime: "x", handler: "y", launcherType: "z", shouldAddHelpers: true, supportsResponseStreaming: false } }`,
    )
    try {
      expect(await Bun.file(join(app.root, ".vercel/output/functions/__hamur.func/.vc-config.json")).json()).toEqual({
        maxDuration: 800,
        regions: ["fra1"],
        runtime: "nodejs26.x",
        handler: "index.mjs",
        launcherType: "Nodejs",
        shouldAddHelpers: false,
        supportsResponseStreaming: true,
      })
    } finally {
      await app.cleanup()
    }
  })

  test("a value that is not an object is a config error", async () => {
    await expect(builtWith(`, vercel: { functions: 800 }`)).rejects.toThrow("vercel.functions must be an object")
    await expect(builtWith(`, vercel: { functions: null }`)).rejects.toThrow("vercel.functions must be an object")
    await expect(builtWith(`, vercel: "fra1"`)).rejects.toThrow("vercel.functions must be an object")
  })

  test("getRequestIP is the first x-real-ip value, trimmed", async () => {
    const app = await builtWith("")
    try {
      const func = join(app.root, ".vercel/output/functions/__hamur.func/index.mjs")
      const script = `import { createServer } from "node:http";
const { default: handler } = await import(${JSON.stringify(pathToFileURL(func).href)});
const server = createServer(handler).listen(0, "127.0.0.1", async () => {
  const url = "http://127.0.0.1:" + server.address().port + "/api/ip";
  const ip = async (headers) => (await fetch(url, { headers })).json();
  console.log(JSON.stringify([
    await ip({ "x-real-ip": "203.0.113.8" }),
    await ip({ "x-real-ip": "203.0.113.8 , 10.0.0.1", "x-forwarded-for": "198.51.100.1" }),
    await ip({ "x-forwarded-for": "198.51.100.1" }),
    await ip({}),
  ]));
  server.close();
});`
      const child = Bun.spawn(["node", "--input-type=module", "-e", script], { stdout: "pipe", stderr: "pipe" })
      const [stdout, stderr] = [await new Response(child.stdout).text(), await new Response(child.stderr).text()]
      expect(await child.exited).toBe(0)
      expect(stderr).toBe("")
      expect(JSON.parse(stdout)).toEqual([{ ip: "203.0.113.8" }, { ip: "203.0.113.8" }, { ip: null }, { ip: null }])
    } finally {
      await app.cleanup()
    }
  })
})

describe("scheduledTasks on vercel", () => {
  let app: FakeApp
  let out: string
  let fetchCron: (path: string, headers?: Record<string, string>, method?: string) => Promise<Response>
  const ticks = () => (globalThis as unknown as { __ticks: string[] }).__ticks
  const saved = process.env.CRON_SECRET
  const path = (expr: string) => `/_hamur/cron?expr=${encodeURIComponent(expr)}`

  beforeAll(async () => {
    app = await createApp(
      {
        "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
        "server/tasks/tick.ts": `import { defineTask } from "hamur/server";
export default defineTask({ run: (_, ctx) => { (globalThis.__ticks ??= []).push(ctx.cron); } });`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "vercel", routeRules: { "/**": { headers: { "cache-control": "public, s-maxage=86400" } } }, scheduledTasks: { "@daily": "tick", "0 0 * * *": "tick", "0 9 * * MON": "tick", "*/15 * * * *": "tick" } }));`,
    )
    await build(await createContext({ rootDir: app.root }))
    out = join(app.root, ".vercel/output")
    const mod = await import(join(out, "functions/__hamur.func/index.mjs"))
    fetchCron = (target, headers, method = "GET") =>
      mod.default.fetch(new Request(`http://x${target}`, { headers, method }))
  })

  afterAll(async () => {
    if (saved === undefined) delete process.env.CRON_SECRET
    else process.env.CRON_SECRET = saved
    await app.cleanup()
  })

  test("config.json has one cron per distinct Vercel form, with the form encoded in the path", async () => {
    const config = await Bun.file(join(out, "config.json")).json()
    expect(config.crons).toEqual([
      { path: "/_hamur/cron?expr=0%200%20*%20*%20*", schedule: "0 0 * * *" },
      { path: "/_hamur/cron?expr=0%209%20*%20*%201", schedule: "0 9 * * 1" },
      { path: "/_hamur/cron?expr=*%2F15%20*%20*%20*%20*", schedule: "*/15 * * * *" },
    ])
  })

  test("a build without scheduledTasks writes no crons", async () => {
    const plain = await createApp(
      { "app/pages/index.ts": `export default () => "<h1>home</h1>";` },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "vercel" }));`,
    )
    try {
      await build(await createContext({ rootDir: plain.root }))
      expect((await Bun.file(join(plain.root, ".vercel/output/config.json")).json()).crons).toBeUndefined()
    } finally {
      await plain.cleanup()
    }
  })

  test("without CRON_SECRET the path is a 404 and one error line names the expression", async () => {
    delete process.env.CRON_SECRET
    const lines: string[] = []
    const write = process.stderr.write
    process.stderr.write = ((chunk: string | Uint8Array) => (
      lines.push(String(chunk)),
      true
    )) as typeof process.stderr.write
    try {
      expect((await fetchCron(path("0 0 * * *"), { authorization: "Bearer anything" })).status).toBe(404)
      expect((await fetchCron(path("0 0 * * *"))).status).toBe(404)
    } finally {
      process.stderr.write = write
    }
    const refused = lines.filter((line) => line.includes("was refused"))
    expect(refused).toHaveLength(1)
    expect(JSON.parse(refused[0]!)).toMatchObject({
      level: "error",
      msg: `vercel cron "0 0 * * *" was refused: set CRON_SECRET in the project's environment`,
    })
    expect(ticks()?.length ?? 0).toBe(0)
  })

  test("a missing or wrong secret is a 401 and runs nothing", async () => {
    process.env.CRON_SECRET = "s3cret-value-of-length"
    for (const headers of [
      undefined,
      { authorization: "Bearer wrong" },
      { authorization: "Bearer s3cret-value-of-length-x" },
      { authorization: "s3cret-value-of-length" },
    ]) {
      expect((await fetchCron(path("0 0 * * *"), headers)).status).toBe(401)
    }
    expect(ticks()?.length ?? 0).toBe(0)
  })

  test("the right secret runs the tasks of the expression once, with each written expression as ctx.cron", async () => {
    process.env.CRON_SECRET = "s3cret-value-of-length"
    const headers = { authorization: "Bearer s3cret-value-of-length" }
    const response = await fetchCron(path("0 0 * * *"), headers)
    expect(response.status).toBe(200)
    expect(ticks().sort()).toEqual(["0 0 * * *", "@daily"])
    ticks().length = 0
    expect((await fetchCron(path("0 9 * * 1"), headers)).status).toBe(200)
    expect(ticks()).toEqual(["0 9 * * MON"])
  })

  test("a route rule's cache-control never reaches the cron answer, in the function or in the platform routes", async () => {
    process.env.CRON_SECRET = "s3cret-value-of-length"
    const response = await fetchCron(path("0 0 * * *"), { authorization: "Bearer s3cret-value-of-length" })
    expect(response.status).toBe(200)
    expect(response.headers.get("cache-control")).toBe("no-store")
    const config = await Bun.file(join(out, "config.json")).json()
    const last = config.routes.filter((route: Record<string, any>) => route.headers?.["cache-control"]).at(-1)
    expect(last).toEqual({
      src: "^/_hamur/cron$",
      caseSensitive: true,
      headers: { "cache-control": "no-store" },
      continue: true,
    })
    expect(new RegExp(last.src).test("/_hamur/cron")).toBe(true)
  })

  test("with CRON_SECRET unset every method is a 404", async () => {
    delete process.env.CRON_SECRET
    for (const method of ["GET", "POST", "PUT", "DELETE"])
      expect((await fetchCron(path("0 0 * * *"), undefined, method)).status).toBe(404)
  })

  test("an unknown expression is a 404 with the secret and a POST a 405", async () => {
    process.env.CRON_SECRET = "s3cret-value-of-length"
    const headers = { authorization: "Bearer s3cret-value-of-length" }
    ticks().length = 0
    expect((await fetchCron(path("1 1 * * *"), headers)).status).toBe(404)
    expect((await fetchCron(path("0 0 * * *"), headers, "POST")).status).toBe(405)
    expect(ticks()).toEqual([])
  })
})

type FakeMessage = {
  topic: string
  region: string
  body: string
  contentType: string | null
  delay: string | null
  deployment: string | null
  lease?: string
  acked: boolean
  deliveries: number
}

/** Vercel Queues' HTTP API (`/api/v3`, read 2026-11-03) as `@vercel/queue` 0.11.0 calls it: a message lives in the region it was sent to, only the trigger's consumer group sees it, and it is gone only after a `DELETE` of its current lease. */
function fakeVercelQueues(token: string, consumerGroup: string) {
  const messages = new Map<string, FakeMessage>()
  const calls: string[] = []
  const patches: Array<{ status: number; body: unknown }> = []
  const patchAnswers: number[] = []
  let next = 0
  const lease = (message: FakeMessage) => {
    message.lease = `rh_${++next}`
    message.deliveries++
    return message.lease
  }
  const handle = async (request: Request): Promise<Response> => {
    const url = new URL(request.url)
    const region = /^([a-z]{2,5}[0-9]{1,2})\.vercel-queue\.com$/.exec(url.hostname)?.[1]
    calls.push(`${request.method} ${region} ${url.pathname}`)
    if (!region) return new Response(null, { status: 404 })
    if (request.headers.get("authorization") !== `Bearer ${token}`)
      return Response.json({ error: "Missing or invalid authentication token" }, { status: 401 })
    const parts = url.pathname.split("/").map(decodeURIComponent)
    if (parts.slice(0, 4).join("/") !== "/api/v3/topic") return new Response(null, { status: 404 })
    const [topic, consumer, group, kind, key] = parts.slice(4)
    if (request.method === "POST" && consumer === undefined) {
      const id = `msg_${++next}`
      const delay = request.headers.get("vqs-delay-seconds")
      if (delay !== null && !(Number.isInteger(Number(delay)) && Number(delay) >= 0 && Number(delay) <= 604_800))
        return new Response("invalid delay", { status: 400 })
      messages.set(id, {
        topic: topic!,
        region,
        body: await request.text(),
        contentType: request.headers.get("content-type"),
        delay,
        deployment: request.headers.get("vqs-deployment-id"),
        acked: false,
        deliveries: 0,
      })
      return Response.json({ messageId: id }, { status: 201, headers: { "vqs-message-id": id } })
    }
    if (consumer !== "consumer" || group !== consumerGroup) return new Response(null, { status: 404 })
    if (request.method === "POST" && kind === "id") {
      if (!request.headers.get("accept")?.includes("multipart/mixed"))
        return new Response("missing Accept", { status: 400 })
      const message = messages.get(key!)
      if (!message || message.topic !== topic || message.region !== region) return new Response(null, { status: 404 })
      if (message.acked) return new Response(null, { status: 410 })
      if (message.lease) return new Response(null, { status: 409, headers: { "retry-after": "30" } })
      const receipt = lease(message)
      const boundary = `vqs-boundary-${next}`
      const body = `--${boundary}\r\nContent-Type: ${message.contentType}\r\nVqs-Message-Id: ${key}\r\nVqs-Receipt-Handle: ${receipt}\r\nVqs-Delivery-Count: ${message.deliveries}\r\nVqs-Timestamp: 2026-11-03T12:00:00.000Z\r\n\r\n${message.body}\r\n--${boundary}--\r\n`
      return new Response(body, { headers: { "content-type": `multipart/mixed; boundary=${boundary}` } })
    }
    const message = [...messages.values()].find(
      (entry) => entry.topic === topic && entry.region === region && entry.lease === key,
    )
    if (kind !== "lease" || !message) return new Response(null, { status: 409 })
    if (request.method === "DELETE") {
      message.acked = true
      message.lease = undefined
      return new Response(null, { status: 204 })
    }
    if (request.method === "PATCH") {
      const status = patchAnswers.shift() ?? 200
      patches.push({ status, body: await request.json() })
      return status === 200 ? Response.json({ success: true }) : Response.json({ error: "refused" }, { status })
    }
    return new Response(null, { status: 405 })
  }
  return {
    messages,
    calls,
    patches,
    patchAnswers,
    fetch: (input: RequestInfo | URL, init?: RequestInit) => handle(new Request(input, init)),
    expire: (id: string) => void (messages.get(id)!.lease = undefined),
    callback(id: string, options: { inline?: boolean; deadline?: number; token?: string } = {}): Request {
      const message = messages.get(id)
      const headers: Record<string, string> = {
        "ce-type": "com.vercel.queue.v2beta",
        "ce-vqsqueuename": message?.topic ?? "jobs",
        "ce-vqsconsumergroup": consumerGroup,
        "ce-vqsmessageid": id,
        "ce-vqsregion": message?.region ?? "iad1",
        ...(options.token ? { "x-vercel-oidc-token": options.token } : {}),
      }
      if (!options.inline || !message) return new Request("http://queue/", { method: "POST", headers })
      const receipt = lease(message)
      return new Request("http://queue/", {
        method: "POST",
        headers: {
          ...headers,
          "ce-vqsreceipthandle": receipt,
          "ce-vqsdeliverycount": String(message.deliveries),
          "ce-vqsvisibilitydeadline": new Date(options.deadline ?? Date.now() + 300_000).toISOString(),
          "content-type": message.contentType!,
        },
        body: message.body,
      })
    },
  }
}

describe("Vercel Queues", () => {
  const TOKEN = "oidc-token-of-the-deployment"
  const ECHO = `import { defineTask } from "hamur/server";
export default defineTask({ run: (payload) => { const seen = (globalThis.__vq678 ??= { runs: [], errors: [] }); seen.runs.push(payload); if (payload?.fail) throw new Error("task failed"); } });`
  type Seen = { runs: unknown[]; errors: unknown[]; gate?: Promise<void> }
  const seen = () => ((globalThis as unknown as { __vq678?: Seen }).__vq678 ??= { runs: [], errors: [] })
  const saved = {
    VERCEL_OIDC_TOKEN: process.env.VERCEL_OIDC_TOKEN,
    VERCEL_DEPLOYMENT_ID: process.env.VERCEL_DEPLOYMENT_ID,
    VERCEL_REGION: process.env.VERCEL_REGION,
  }
  const realFetch = globalThis.fetch
  let app: FakeApp
  let out: string
  let entry: { fetch(request: Request): Promise<Response> }
  let queues: ReturnType<typeof fakeVercelQueues>
  let server: Server
  let consumerURL: string

  const deliver = async (request: Request) => {
    const response = await realFetch(consumerURL, {
      method: request.method,
      headers: request.headers,
      body: await request.text(),
    })
    return [response.status, await response.json()]
  }
  const send = async (payload: unknown, delay?: number, task?: string) => {
    const response = await entry.fetch(
      new Request("http://x/api/send", { method: "POST", body: JSON.stringify({ payload, delay, task }) }),
    )
    expect(await response.text()).toBe("queued")
    return [...queues.messages.keys()].at(-1)!
  }

  beforeAll(async () => {
    app = await createApp(
      {
        "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
        "server/tasks/echo.ts": ECHO,
        "server/tasks/slow.ts": `import { defineTask } from "hamur/server";
export default defineTask({ run: async () => { await globalThis.__vq678.gate; globalThis.__vq678.runs.push("slow"); } });`,
        "POST /api/send": `import { enqueue } from "hamur/server";
export default async (event) => { const { payload, delay, task = "echo" } = await event.request.json(); const value = payload?.at ? { ...payload, at: new Date(payload.at) } : payload; await enqueue(task, value, delay === undefined ? {} : { delay }); return "queued"; };`,
        "POST /api/caught": `import { enqueue } from "hamur/server";
export default async () => { try { await enqueue("echo", {}); } catch (error) { return error.message; } return "queued"; };`,
        "plugin errors": `export default (server) => { server.hooks.hook("task:error", (error, info) => { (globalThis.__vq678 ??= { runs: [], errors: [] }).errors.push([info.name, info.trigger, error.message]); }); };`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "vercel", vercel: { functions: { maxDuration: 300 } }, tasks: { queue: { name: "jobs" } } }));`,
    )
    await build(await createContext({ rootDir: app.root }))
    out = join(app.root, ".vercel/output")
    queues = fakeVercelQueues(TOKEN, "__hamur_Svercel_Squeue")
    globalThis.fetch = Object.assign(
      (input: RequestInfo | URL, init?: RequestInit) => {
        const url = input instanceof Request ? input.url : String(input)
        return new URL(url).hostname.endsWith(".vercel-queue.com") ? queues.fetch(input, init) : realFetch(input, init)
      },
      { preconnect: realFetch.preconnect },
    ) as typeof fetch
    process.env.VERCEL_OIDC_TOKEN = TOKEN
    process.env.VERCEL_DEPLOYMENT_ID = "dpl_678"
    delete process.env.VERCEL_REGION
    entry = (await import(join(out, "functions/_hamur/vercel/queue.func/index.mjs"))).default
    const consumer = (await import(join(out, "functions/_hamur/vercel/queue.func/queue.mjs"))).default
    server = createServer(consumer).listen(0, "127.0.0.1")
    await new Promise((resolve) => server.once("listening", resolve))
    consumerURL = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`
  }, 60_000)

  afterAll(async () => {
    globalThis.fetch = realFetch
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
    await new Promise((resolve) => server.close(resolve))
    await app.cleanup()
  })

  test("a region that is not a Vercel region code and a missing OIDC token are refused with their codes", async () => {
    const caught = async () => (await entry.fetch(new Request("http://x/api/caught", { method: "POST" }))).text()
    process.env.VERCEL_REGION = "Not A Region"
    try {
      expect(await caught()).toContain('HAMUR_E2163 Vercel Queues region "Not A Region" is not a Vercel region code')
    } finally {
      delete process.env.VERCEL_REGION
    }
    delete process.env.VERCEL_OIDC_TOKEN
    try {
      expect(await caught()).toContain("HAMUR_E2164 Vercel Queues needs the OIDC token")
    } finally {
      process.env.VERCEL_OIDC_TOKEN = TOKEN
    }
  })

  test("the consumer is its own function with the queue trigger for tasks.queue.name; __hamur.func and the routes have none", async () => {
    expect(await Bun.file(join(out, "functions/_hamur/vercel/queue.func/.vc-config.json")).json()).toEqual({
      maxDuration: 300,
      runtime: VERCEL_RUNTIME,
      handler: "queue.mjs",
      launcherType: "Nodejs",
      shouldAddHelpers: false,
      supportsResponseStreaming: true,
      experimentalTriggers: [{ type: "queue/v2beta", topic: "jobs", consumer: "__hamur_Svercel_Squeue" }],
    })
    expect(await Bun.file(join(out, "functions/_hamur/vercel/queue.func/package.json")).json()).toEqual({
      type: "module",
    })
    expect(
      (await Bun.file(join(out, "functions/__hamur.func/.vc-config.json")).json()).experimentalTriggers,
    ).toBeUndefined()
    expect(JSON.stringify((await Bun.file(join(out, "config.json")).json()).routes)).not.toContain("queue")
  })

  test("a build without tasks.queue writes no consumer function", async () => {
    const plain = await createApp(
      { "app/pages/index.ts": `export default () => "<h1>home</h1>";` },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "vercel" }));`,
    )
    try {
      await build(await createContext({ rootDir: plain.root }))
      expect(await readdir(join(plain.root, ".vercel/output/functions"))).toEqual(["__hamur.func"])
    } finally {
      await plain.cleanup()
    }
  })

  test("enqueue publishes { task, payload } to the topic with the OIDC token, the deployment and Vqs-Delay-Seconds, and runs nothing in process", async () => {
    const id = await send({ n: 1 }, 5)
    expect(queues.calls.at(-1)).toBe("POST iad1 /api/v3/topic/jobs")
    expect(queues.messages.get(id)).toMatchObject({
      topic: "jobs",
      body: JSON.stringify({ task: "echo", payload: '{"n":1}' }),
      contentType: "application/json",
      delay: "5",
      deployment: "dpl_678",
    })
    expect(queues.messages.get(await send({ n: 2 }))!.delay).toBeNull()
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(seen().runs).toEqual([])
  })

  test("a pushed message id is received, its task runs once with the parsed payload and its lease is deleted; a second delivery runs nothing", async () => {
    seen().runs.length = 0
    const at = new Date("2026-11-03T00:00:00.000Z")
    const id = await send({ n: 3, at })
    const before = queues.calls.length
    expect(await deliver(queues.callback(id))).toEqual([200, { status: "success" }])
    expect(seen().runs).toEqual([{ n: 3, at }])
    expect(queues.messages.get(id)!.acked).toBe(true)
    expect(queues.calls.slice(before).map((call) => call.replace(/rh_\d+$/, "rh"))).toEqual([
      `POST iad1 /api/v3/topic/jobs/consumer/__hamur_Svercel_Squeue/id/${id}`,
      "DELETE iad1 /api/v3/topic/jobs/consumer/__hamur_Svercel_Squeue/lease/rh",
    ])
    expect(await deliver(queues.callback(id))).toEqual([200, { status: "skipped" }])
    expect(seen().runs).toHaveLength(1)
  })

  test("a message pushed inline with its receipt handle runs once and is acknowledged without a receive", async () => {
    seen().runs.length = 0
    const id = await send({ n: 4 })
    const before = queues.calls.length
    expect(await deliver(queues.callback(id, { inline: true }))).toEqual([200, { status: "success" }])
    expect(seen().runs).toEqual([{ n: 4 }])
    expect(queues.messages.get(id)!.acked).toBe(true)
    expect(queues.calls.slice(before).map((call) => call.split(" ")[0])).toEqual(["DELETE"])
  })

  test("a task that throws answers 500, reaches task:error with trigger queue and leaves the message for redelivery", async () => {
    seen().runs.length = 0
    seen().errors.length = 0
    const id = await send({ fail: true })
    expect(await deliver(queues.callback(id))).toEqual([500, { error: "Failed to process queue message" }])
    expect(seen().errors).toEqual([["echo", "queue", "task failed"]])
    expect(queues.messages.get(id)!.acked).toBe(false)
    queues.expire(id)
    expect(await deliver(queues.callback(id))).toEqual([500, { error: "Failed to process queue message" }])
    expect(seen().runs).toHaveLength(2)
    expect(queues.messages.get(id)!.deliveries).toBe(2)
  })

  test("a message that is not { task, payload } is not acknowledged, and a request that is not a callback is a 400", async () => {
    queues.messages.set("msg_raw", {
      topic: "jobs",
      region: "iad1",
      body: `{"hello":1}`,
      contentType: "application/json",
      delay: null,
      deployment: null,
      acked: false,
      deliveries: 0,
    })
    expect(await deliver(queues.callback("msg_raw"))).toEqual([500, { error: "Failed to process queue message" }])
    expect(queues.messages.get("msg_raw")!.acked).toBe(false)
    const response = await realFetch(consumerURL, { method: "POST", body: "{}" })
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: "Invalid content type: expected 'application/cloudevents+json'" })
  })

  test("a message id the service does not know yet answers 500, so Vercel delivers the callback again", async () => {
    expect(await deliver(queues.callback("msg_not_yet"))).toEqual([500, { error: "Failed to process queue message" }])
    expect(queues.calls.at(-1)).toBe("POST iad1 /api/v3/topic/jobs/consumer/__hamur_Svercel_Squeue/id/msg_not_yet")
  })

  test("the follow-up calls go to the callback's region, not VERCEL_REGION", async () => {
    seen().runs.length = 0
    process.env.VERCEL_REGION = "fra1"
    const id = await send({ n: 5 })
    delete process.env.VERCEL_REGION
    expect(queues.messages.get(id)!.region).toBe("fra1")
    const before = queues.calls.length
    expect(await deliver(queues.callback(id))).toEqual([200, { status: "success" }])
    expect(queues.calls.slice(before).map((call) => call.split(" ")[1])).toEqual(["fra1", "fra1"])
    expect(seen().runs).toEqual([{ n: 5 }])
  })

  test("the OIDC token is the invocation's x-vercel-oidc-token header: the callback's, and for enqueue the request context's", async () => {
    seen().runs.length = 0
    delete process.env.VERCEL_OIDC_TOKEN
    const context = Symbol.for("@vercel/request-context")
    const global = globalThis as unknown as Record<symbol, unknown>
    try {
      global[context] = { get: () => ({ headers: { "x-vercel-oidc-token": TOKEN } }) }
      const id = await send({ n: 6 })
      delete global[context]
      expect(await deliver(queues.callback(id))).toEqual([500, { error: "Failed to process queue message" }])
      queues.expire(id)
      expect(await deliver(queues.callback(id, { token: TOKEN }))).toEqual([200, { status: "success" }])
      expect(seen().runs).toEqual([{ n: 6 }])
      const published = queues.messages.size
      const response = await entry.fetch(
        new Request("http://x/api/send", { method: "POST", body: JSON.stringify({ payload: 7 }) }),
      )
      expect(response.status).toBe(500)
      expect(queues.messages.size).toBe(published)
    } finally {
      delete global[context]
      process.env.VERCEL_OIDC_TOKEN = TOKEN
    }
  })

  test("while a task runs the lease is renewed with { visibilityTimeoutSeconds: 300 }, again 3 s after a 429, and no more after a 409", async () => {
    let release!: () => void
    seen().gate = new Promise<void>((resolve) => (release = resolve))
    seen().runs.length = 0
    const id = await send(undefined, undefined, "slow")
    queues.patchAnswers.push(429, 409)
    const answered = deliver(queues.callback(id, { inline: true, deadline: Date.now() - 1000 }))
    const deadline = Date.now() + 6000
    while (queues.patches.length < 2 && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 20))
    await new Promise((resolve) => setTimeout(resolve, 3500))
    expect(queues.patches).toEqual([
      { status: 429, body: { visibilityTimeoutSeconds: 300 } },
      { status: 409, body: { visibilityTimeoutSeconds: 300 } },
    ])
    release()
    expect(await answered).toEqual([200, { status: "success" }])
    expect(seen().runs).toEqual(["slow"])
    expect(queues.messages.get(id)!.acked).toBe(true)
  }, 15_000)
})

test("with server.csp the directives a meta cannot hold go on static files only, in the hit phase, never on the function's answers", () => {
  const hamur = (csp: Parameters<typeof resolveCsp>[0]) =>
    ({
      tasks: [],
      options: {
        app: { baseURL: "/", buildAssetsDir: "/_hamur/", caseSensitive: true },
        routeRules: {},
        scheduledTasks: {},
        tasks: { runOnStart: [] },
        server: { securityHeaders: { ...SECURITY_HEADERS }, csp: resolveCsp(csp) },
      },
    }) as unknown as HamurContext
  const routes = vercelRoutes(hamur({}))
  expect(routes[0]).toEqual({ src: "^/.*$", caseSensitive: true, headers: { ...SECURITY_HEADERS }, continue: true })
  expect(routes.slice(-4)).toEqual([
    { handle: "filesystem" },
    { src: "^/.*$", caseSensitive: true, dest: "/__hamur" },
    { handle: "hit" },
    {
      src: "^/.*$",
      caseSensitive: true,
      headers: { "content-security-policy": "frame-ancestors 'self'" },
      continue: true,
    },
  ])
  const beforeFunction = routes.slice(
    0,
    routes.findIndex((route) => (route as { dest?: string }).dest === "/__hamur"),
  )
  expect(JSON.stringify(beforeFunction)).not.toContain("content-security-policy")
  expect(vercelRoutes(hamur({ reportOnly: true })).at(-1)).toEqual({
    src: "^/.*$",
    caseSensitive: true,
    headers: { "content-security-policy-report-only": "frame-ancestors 'self'" },
    continue: true,
  })
  expect(vercelRoutes(hamur({ directives: { "frame-ancestors": false } })).at(-1)).toEqual({
    src: "^/.*$",
    caseSensitive: true,
    dest: "/__hamur",
  })
  expect(vercelRoutes(hamur(false)).at(-1)).toEqual({ src: "^/.*$", caseSensitive: true, dest: "/__hamur" })
  expect(vercelRoutes(hamur({ report: true })).at(-1)).toEqual({
    src: "^/.*$",
    caseSensitive: true,
    headers: {
      "content-security-policy": "frame-ancestors 'self'; report-uri /_hamur/reports; report-to hamur",
      "reporting-endpoints": 'hamur="/_hamur/reports"',
    },
    continue: true,
  })
})

test("a shell path gets private, no-store and no-store CDN headers after every rule's headers, before the files and the function", () => {
  const hamur = (routeRules: unknown) =>
    ({
      tasks: [],
      routeRules,
      options: {
        app: { baseURL: "/", buildAssetsDir: "/_hamur/", caseSensitive: true },
        routeRules: {},
        scheduledTasks: {},
        tasks: { runOnStart: [] },
        server: { securityHeaders: {}, csp: resolveCsp(false) },
      },
    }) as unknown as HamurContext
  const routes = vercelRoutes(
    hamur({
      "/**": { headers: { "cache-control": "public, s-maxage=600", "cdn-cache-control": "max-age=600" } },
      "/product": { prerender: "shell" },
      "/shop/:id": { prerender: "shell" },
      "/n/:id(\\d+)": { prerender: "shell" },
    }),
  )
  const shell = {
    "cache-control": "private, no-store",
    "cdn-cache-control": "no-store",
    "vercel-cdn-cache-control": "no-store",
  }
  expect(routes).toEqual([
    {
      src: expect.stringMatching(/^\^\/_hamur\//),
      caseSensitive: true,
      headers: { "cache-control": "public, max-age=31536000, immutable" },
      continue: true,
    },
    {
      src: "^(?:/(.*))?$",
      caseSensitive: true,
      headers: { "cache-control": "public, s-maxage=600", "cdn-cache-control": "max-age=600" },
      continue: true,
    },
    { src: "^/shop/[^/]+/?$", caseSensitive: true, headers: shell, continue: true },
    { src: "^/product/?$", caseSensitive: true, headers: shell, continue: true },
    { handle: "filesystem" },
    { src: "^/.*$", caseSensitive: true, dest: "/__hamur" },
  ])
})

test("each later entry of a conditional key misses the one has of every earlier entry, so Vercel sets only the first entry's headers", () => {
  const hamur = (routeRules: unknown) =>
    ({
      tasks: [],
      routeRules,
      options: {
        app: { baseURL: "/", buildAssetsDir: "/_hamur/", caseSensitive: true },
        routeRules: {},
        scheduledTasks: {},
        tasks: { runOnStart: [] },
        server: { securityHeaders: {}, csp: resolveCsp(false) },
      },
    }) as unknown as HamurContext
  const exact = {
    "/x": [
      { when: { has: [{ type: "header", key: "x-a" }] }, headers: { which: "a" } },
      { when: { has: [{ type: "cookie", key: "b", value: "1" }] }, headers: { which: "b" } },
      { headers: { which: "none" } },
    ],
  }
  expect(vercelRoutes(hamur(exact)).filter((route) => (route as { src?: string }).src === "^/x/?$")).toEqual([
    {
      src: "^/x/?$",
      caseSensitive: true,
      has: [{ type: "header", key: "x-a" }],
      headers: { which: "a" },
      continue: true,
    },
    {
      src: "^/x/?$",
      caseSensitive: true,
      has: [{ type: "cookie", key: "b", value: "^(?:1)$" }],
      missing: [{ type: "header", key: "x-a" }],
      headers: { which: "b" },
      continue: true,
    },
    {
      src: "^/x/?$",
      caseSensitive: true,
      missing: [
        { type: "header", key: "x-a" },
        { type: "cookie", key: "b", value: "^(?:1)$" },
      ],
      headers: { which: "none" },
      continue: true,
    },
  ])
  expect(functionHeaderWarnings(hamur(exact), "vercel")).toEqual([])
  const loose = {
    "/y": [
      {
        when: {
          has: [
            { type: "header", key: "x-a" },
            { type: "header", key: "x-b" },
          ],
        },
        headers: { which: "ab" },
      },
      { when: { has: [{ type: "header", key: "x-c" }] }, headers: { which: "c" } },
    ],
  }
  expect(vercelRoutes(hamur(loose)).some((route) => (route as { src?: string }).src === "^/y/?$")).toBe(false)
  expect(functionHeaderWarnings(hamur(loose), "vercel")).toEqual([
    'Route rule "/y" headers are matched by the function only (condition): files the vercel platform serves under it do not get them.',
  ])
})

describe("isr on vercel is a prerender function per pattern, revalidated on demand", () => {
  const TOKEN = "isr-bypass-token-of-the-c622-test-build"
  const HOST = "c622.vercel.test"
  const rules = {
    "/news": { prerender: true, isr: 60 },
    "/forever": { isr: true },
    "/blog/**": { isr: 60, cache: { allowQuery: ["page"] } },
    "/blog/private": { isr: false },
    "/api/where": { isr: 60 },
  }
  const saved = {
    HAMUR_ISR_BYPASS_TOKEN: process.env.HAMUR_ISR_BYPASS_TOKEN,
    VERCEL_URL: process.env.VERCEL_URL,
    VERCEL_AUTOMATION_BYPASS_SECRET: process.env.VERCEL_AUTOMATION_BYPASS_SECRET,
  }
  const realFetch = globalThis.fetch
  const heads: Array<{ url: string; method: string; token: string | null; bypass?: string }> = []
  let answer = 200
  let app: FakeApp
  let out: string
  let config: { routes: Array<Record<string, any>> }
  let entry: ((req: unknown, res: unknown) => void) & { fetch(request: Request): Promise<Response> }
  let server: Server
  let origin: string

  beforeAll(async () => {
    app = await createApp(
      {
        "app/pages/index.ts": `export default () => '<a href="/news">news</a>';`,
        "app/pages/news.ts": `export default () => "<h1>news</h1>";`,
        "app/pages/forever.ts": `export default () => "<h1>forever</h1>";`,
        "app/pages/about.ts": `export default () => "<h1>about</h1>";`,
        "app/pages/blog/[slug].ts": `export default () => "<h1>post</h1>";`,
        "/api/where": `export default (event) => ({ path: event.url.pathname, search: event.url.search });`,
        "POST /api/revalidate": `import { invalidateRouteCache, revalidatePath } from "hamur/server";
export default async (event) => { const { path, url } = await event.request.json(); if (url) await invalidateRouteCache(url); else await revalidatePath(path); return "ok"; };`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "vercel", routeRules: ${JSON.stringify(rules)} }));`,
    )
    process.env.HAMUR_ISR_BYPASS_TOKEN = TOKEN
    try {
      await build(await createContext({ rootDir: app.root }))
    } finally {
      if (saved.HAMUR_ISR_BYPASS_TOKEN === undefined) delete process.env.HAMUR_ISR_BYPASS_TOKEN
      else process.env.HAMUR_ISR_BYPASS_TOKEN = saved.HAMUR_ISR_BYPASS_TOKEN
    }
    out = join(app.root, ".vercel/output")
    config = await Bun.file(join(out, "config.json")).json()
    globalThis.fetch = Object.assign(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const request = new Request(input, init)
        if (new URL(request.url).hostname !== HOST) return realFetch(input, init)
        const bypass = request.headers.get("x-vercel-protection-bypass")
        heads.push({
          url: request.url,
          method: request.method,
          token: request.headers.get("x-prerender-revalidate"),
          ...(bypass === null ? {} : { bypass }),
        })
        return new Response(null, { status: answer })
      },
      { preconnect: realFetch.preconnect },
    ) as typeof fetch
    process.env.VERCEL_URL = HOST
    delete process.env.VERCEL_AUTOMATION_BYPASS_SECRET
    entry = (await import(join(out, "functions/__hamur.func/index.mjs"))).default
    server = createServer(entry as never).listen(0, "127.0.0.1")
    await new Promise((resolve) => server.once("listening", resolve))
    origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  }, 60_000)

  afterAll(async () => {
    globalThis.fetch = realFetch
    for (const name of ["VERCEL_URL", "VERCEL_AUTOMATION_BYPASS_SECRET"] as const) {
      if (saved[name] === undefined) delete process.env[name]
      else process.env[name] = saved[name]
    }
    await new Promise((resolve) => server.close(resolve))
    await app.cleanup()
  })

  const prerenderConfig = (dest: string) => Bun.file(join(out, "functions", `${dest}-isr.prerender-config.json`)).json()

  test('"/blog/**": { isr: 60 } gives functions/blog/[...]-isr.prerender-config.json, allowQuery from cache.allowQuery with __isr_route', async () => {
    expect(await prerenderConfig("blog/[...]")).toEqual({
      expiration: 60,
      bypassToken: TOKEN,
      allowQuery: ["page", "__isr_route"],
      passQuery: true,
    })
    expect(await prerenderConfig("forever")).toEqual({
      expiration: false,
      bypassToken: TOKEN,
      allowQuery: ["__isr_route"],
      passQuery: true,
    })
    expect(await Bun.file(join(out, "functions/blog/[...]-isr.prerender-fallback.html")).exists()).toBe(false)
  })

  test("each <dest>-isr.func is a link to __hamur-isr.func, the main function told that Vercel keeps its answers; neither holds one", async () => {
    for (const dest of ["blog/[...]", "news", "forever", "api/where"]) {
      const func = join(out, "functions", `${dest}-isr.func`)
      expect((await lstat(func)).isSymbolicLink()).toBe(true)
      expect(await realpath(func)).toBe(await realpath(join(out, "functions/__hamur-isr.func")))
    }
    const settings = (name: string) => Bun.file(join(out, "functions", name, ".vc-config.json")).json()
    const main = await settings("__hamur.func")
    expect(main.environment).toBeUndefined()
    expect(await settings("__hamur-isr.func")).toEqual({ ...main, environment: { HAMUR_VERCEL_ISR: "1" } })
    expect((await readdir(join(out, "functions/__hamur-isr.func"))).includes("isr")).toBe(false)
    expect(await Bun.file(join(out, "functions/blog/private-isr.prerender-config.json")).exists()).toBe(false)
    expect((await readdir(join(out, "functions/__hamur.func"))).includes("isr")).toBe(false)
  })

  test("a prerendered isr path is the function's fallback, not a static file", async () => {
    expect(await prerenderConfig("news")).toEqual({
      expiration: 60,
      bypassToken: TOKEN,
      allowQuery: ["__isr_route"],
      passQuery: true,
      fallback: "news-isr.prerender-fallback.html",
    })
    expect(await Bun.file(join(out, "functions/news-isr.prerender-fallback.html")).text()).toContain("<h1>news</h1>")
    expect(await Bun.file(join(out, "static/news/index.html")).exists()).toBe(false)
  })

  test("config.json routes isr paths to their function after the files, most specific first, isr: false to __hamur", () => {
    const srcs = config.routes.map((route) => route.src ?? route.handle)
    const at = (src: string) => srcs.indexOf(src)
    const blog = config.routes.find((route) => route.dest === "/blog/[...]-isr?__isr_route=$__isr_route")!
    expect(blog.src).toBe("^(?<__isr_route>/blog(?:/(.*))?)$")
    expect(new RegExp(blog.src).exec("/blog/a/b")?.groups?.__isr_route).toBe("/blog/a/b")
    expect(config.routes.find((route) => route.src === "^/blog/private/?$" && !route.continue)).toEqual({
      src: "^/blog/private/?$",
      caseSensitive: true,
      dest: "/__hamur",
    })
    expect(config.routes.find((route) => route.dest === "/news-isr?__isr_route=$__isr_route")!.src).toBe(
      "^(?<__isr_route>/news/?)$",
    )
    expect(at("filesystem")).toBeLessThan(at("^/blog/private/?$"))
    expect(at("^/blog/private/?$")).toBeLessThan(at(blog.src))
    expect(at(blog.src)).toBeLessThan(srcs.lastIndexOf("^/.*$"))
  })

  test("the function restores the path from __isr_route, the query or the x-now-route-matches header, and drops the parameter", async () => {
    const where = async (path: string, headers: Record<string, string> = {}) =>
      inIsrFunction(async () => (await realFetch(`${origin}${path}`, { headers })).json())
    expect(await where("/api/where-isr?__isr_route=/api/where&x=1")).toEqual({ path: "/api/where", search: "?x=1" })
    expect(
      await where("/api/where-isr?__isr_route=%2Fapi%2Fwhere&x=1", { "x-now-route-matches": "0=api%2Fwhere" }),
    ).toEqual({ path: "/api/where", search: "?x=1" })
    expect(await where("/api/where-isr?x=1", { "x-now-route-matches": "__isr_route=%2Fapi%2Fwhere" })).toEqual({
      path: "/api/where",
      search: "?x=1",
    })
    expect(await where("/api/where?__isr_route=/about")).toEqual({ path: "/api/where", search: "" })
  })

  test("revalidatePath and invalidateRouteCache send one HEAD with x-prerender-revalidate for an isr path, none for another", async () => {
    const revalidate = async (body: Record<string, string>) => {
      const response = await entry.fetch(
        new Request("http://x/api/revalidate", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        }),
      )
      expect(await response.text()).toBe("ok")
      await new Promise((resolve) => setTimeout(resolve, 20))
    }
    heads.length = 0
    await revalidate({ path: "/blog/hello" })
    expect(heads).toEqual([{ url: `https://${HOST}/blog/hello`, method: "HEAD", token: TOKEN }])
    heads.length = 0
    await revalidate({ url: "https://example.com/news" })
    expect(heads).toEqual([{ url: `https://${HOST}/news`, method: "HEAD", token: TOKEN }])
    heads.length = 0
    await revalidate({ path: "/about" })
    await revalidate({ path: "/blog/private" })
    await revalidate({ url: "https://example.com/about" })
    expect(heads).toEqual([])
  })

  test("a revalidation without VERCEL_URL is reported with its code", async () => {
    const lines: string[] = []
    const write = process.stderr.write
    process.stderr.write = ((chunk: string | Uint8Array) => {
      lines.push(String(chunk))
      return true
    }) as typeof process.stderr.write
    delete process.env.VERCEL_URL
    try {
      const response = await entry.fetch(
        new Request("http://x/api/revalidate", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ path: "/blog/hello" }),
        }),
      )
      expect(await response.text()).toBe("ok")
      await new Promise((resolve) => setTimeout(resolve, 50))
    } finally {
      process.env.VERCEL_URL = HOST
      process.stderr.write = write
    }
    expect(lines.some((line) => line.includes("HAMUR_E2165 ISR revalidation needs VERCEL_URL"))).toBe(true)
  })

  test("with VERCEL_AUTOMATION_BYPASS_SECRET the HEAD passes Deployment Protection; without it a 401 warns once and names the variable", async () => {
    const revalidate = async (path: string) => {
      const response = await entry.fetch(
        new Request("http://x/api/revalidate", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ path }),
        }),
      )
      expect(await response.text()).toBe("ok")
    }
    heads.length = 0
    process.env.VERCEL_AUTOMATION_BYPASS_SECRET = "protection-bypass-secret"
    try {
      await revalidate("/blog/hello")
      await new Promise((resolve) => setTimeout(resolve, 20))
    } finally {
      delete process.env.VERCEL_AUTOMATION_BYPASS_SECRET
    }
    expect(heads).toEqual([
      { url: `https://${HOST}/blog/hello`, method: "HEAD", token: TOKEN, bypass: "protection-bypass-secret" },
    ])
    const lines: string[] = []
    const write = process.stderr.write
    process.stderr.write = ((chunk: string | Uint8Array) => {
      lines.push(String(chunk))
      return true
    }) as typeof process.stderr.write
    answer = 401
    try {
      await revalidate("/blog/a")
      await revalidate("/blog/b")
      const deadline = performance.now() + 1000
      while (heads.length < 3 && performance.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 10))
      await new Promise((resolve) => setTimeout(resolve, 50))
    } finally {
      answer = 200
      process.stderr.write = write
    }
    const warned = lines.filter((line) => line.includes("VERCEL_AUTOMATION_BYPASS_SECRET"))
    expect(warned.length).toBe(1)
    expect(warned[0]).toContain("Vercel Deployment Protection blocks VERCEL_URL")
    expect(lines.filter((line) => line.includes("answered 401 to the ISR revalidation"))).toEqual([])
  })
})

test("revalidatePath with a type warns once per entry, whatever server.cdnPurge.vercel says, since ISR answers carry no tags", () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const revalidate = isrRevalidator({ bypassToken: "t".repeat(32), baseURL: "/" })
    revalidate({ path: "/blog/[slug]", type: "page" })
    revalidate({ path: "/blog", type: "layout" })
    const warned = warn.mock.calls.map((call) => call.map(String).join(" "))
    expect(warned).toHaveLength(1)
    expect(warned[0]).toContain("/blog/[slug]")
    expect(warned[0]).toContain("reaches Vercel's ISR cache only with server.cdnPurge.vercel")
  } finally {
    warn.mockRestore()
  }
})

describe("isr query handling on vercel", () => {
  const setRules = (rules: Record<string, RouteRule>, caseSensitive = true) => {
    setAppRouteRules(createRouteRules(rules, caseSensitive))
    setFileAccess(createFileAccess(rules, caseSensitive))
  }
  const restore = (request: Request) => {
    const asked = isrRequest(request, "/")
    if (asked instanceof Response) throw new Error(`${request.url} answered ${asked.status}`)
    return asked
  }
  afterAll(() => {
    setAppRouteRules(undefined)
    setFileAccess(undefined)
  })

  test("the query form of __isr_route is decoded once, as Vercel encodes it, so %2F and + reach the app as the visitor sent them", () => {
    setRules({ "/blog/**": { isr: 60 }, "/news": { isr: 60 } })
    const restored = restore(new Request("http://x/blog/[...]-isr?__isr_route=%2Fblog%2Fa%252Fb%2Bc&q=1+2"))
    expect(new URL(restored.url).pathname).toBe("/blog/a%2Fb+c")
    expect(new URL(restored.url).search).toBe("?q=1+2")
    const news = restore(
      new Request("http://x/news-isr?__isr_route=%2Fnews", { headers: { "x-now-route-matches": "0=news" } }),
    )
    expect(new URL(news.url).pathname + new URL(news.url).search).toBe("/news")
    const unslashed = restore(
      new Request("http://x/news-isr?__isr_route=%2Fnews", { headers: { "x-now-route-matches": "__isr_route=news" } }),
    )
    expect(new URL(unslashed.url).pathname).toBe("/news")
    const malformed = restore(new Request("http://x/news-isr?__isr_route=%E0&q=1"))
    expect(new URL(malformed.url).pathname + new URL(malformed.url).search).toBe("/news-isr?q=1")
    const header = restore(
      new Request("http://x/blog/[...]-isr?q=1", { headers: { "x-now-route-matches": "__isr_route=%2Fblog%2Fx" } }),
    )
    expect(new URL(header.url).pathname).toBe("/blog/x")
    expect(new URL(restore(new Request("http://x/blog/y?__isr_route=//evil.example/blog")).url).href).toBe(
      "http://x/blog/y",
    )
  })

  test("the entry's fetch, which Vercel's Node launcher calls, restores the ISR path and passes the x-real-ip address", async () => {
    setRules({ "/news": { isr: 60 } })
    const seen: Array<{ url: string; address?: unknown }> = []
    const entry = serve(
      {
        fetch: async (request, platform) => (
          seen.push({ url: request.url, address: platform?.address }),
          new Response("ok")
        ),
      },
      { isr: { bypassToken: "t".repeat(32), baseURL: "/" } },
    )
    try {
      await inIsrFunction(async () => {
        await entry.fetch(
          new Request("https://x/news-isr?__isr_route=%2Fnews", { headers: { "x-real-ip": "203.0.113.7, 10.0.0.1" } }),
        )
        await entry.fetch(new Request("https://x/news-isr?__isr_route=%2Fnews"), { address: "198.51.100.2" })
      })
    } finally {
      setIsrRevalidator(undefined)
      setDraftBypass(undefined)
      setCdnPurge(undefined)
    }
    expect(seen).toEqual([
      { url: "https://x/news", address: "203.0.113.7" },
      { url: "https://x/news", address: "198.51.100.2" },
    ])
  })

  test("a request a prerender function restores to a path under an access rule is a 404, however the path is written", async () => {
    setRules({
      "/blog/**": { isr: 60 },
      "/**": { isr: 60 },
      "/admin/**": { basicAuth: { username: "a", password: "b" } },
    })
    for (const path of ["/admin", "/admin/x", "//admin", "/%61dmin", "/blog/%2e%2e/admin", "/blog/../admin"]) {
      for (const [query, headers] of [
        [`?__isr_route=${path}`, {}],
        ["", { "x-now-route-matches": `__isr_route=${encodeURIComponent(path)}` }],
      ] as Array<[string, Record<string, string>]>) {
        const asked = isrRequest(
          new Request(`http://x/blog/[...]-isr${query}`, {
            headers: { authorization: `Basic ${btoa("a:b")}`, ...headers },
          }),
          "/",
        )
        expect([path, asked instanceof Response && asked.status]).toEqual([path, 404])
        expect(await (asked as Response).text()).toBe("Not Found")
      }
    }
    expect(new URL(restore(new Request("http://x/blog/[...]-isr?__isr_route=/blog/a")).url).pathname).toBe("/blog/a")
  })

  test("the function that runs decides what Vercel keeps: each GET of a prerender function, none of the main one", async () => {
    setRules({ "/**": { isr: 60 }, "/admin/**": { basicAuth: { username: "a", password: "b" } } })
    const seen: Request[] = []
    const entry = serve(
      { fetch: async (request) => (seen.push(request), new Response("ok")) },
      { isr: { bypassToken: "t".repeat(32), baseURL: "/" } },
    )
    const kept = () => {
      const request = seen.at(-1)!
      const event = createEvent(request)
      notePlatformKept(event, request)
      return eventInternals(event).answer.keptByPlatform === true
    }
    try {
      for (const query of ["", "?__isr_route=/blog/a"]) {
        const request = () => new Request(`http://x/[...]-isr${query}`)
        await inIsrFunction(() => entry.fetch(request()))
        expect([query, kept()]).toEqual([query, true])
        await entry.fetch(request())
        expect([query, kept()]).toEqual([query, false])
      }
      const own = await inIsrFunction(() => entry.fetch(new Request("http://x/admin/status-isr")))
      expect([own.status, seen.length]).toEqual([404, 4])
    } finally {
      setIsrRevalidator(undefined)
      setDraftBypass(undefined)
      setCdnPurge(undefined)
    }
  })

  test("a request restored to a path in another case than its access rule is a 404 without caseSensitive", () => {
    const rules = { "/**": { isr: 60 }, "/admin/**": { basicAuth: { username: "a", password: "b" } } }
    const asked = () => isrRequest(new Request("http://x/[...]-isr?__isr_route=/Admin/x"), "/")
    setRules(rules, false)
    expect((asked() as Response).status).toBe(404)
    setRules(rules)
    expect(asked()).toBeInstanceOf(Request)
  })

  test("a path under an access rule sends no revalidation HEAD", async () => {
    setRules({ "/**": { isr: 60 }, "/admin/**": { basicAuth: { username: "a", password: "b" } } })
    const saved = { url: process.env.VERCEL_URL, fetch: globalThis.fetch }
    const sent: string[] = []
    process.env.VERCEL_URL = "app.vercel.test"
    globalThis.fetch = Object.assign(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        sent.push(new URL(new Request(input, init).url).pathname)
        return new Response(null)
      },
      { preconnect: saved.fetch.preconnect },
    ) as typeof fetch
    try {
      const revalidate = isrRevalidator({ bypassToken: "t".repeat(32), baseURL: "/" })
      revalidate({ path: "/admin/x" })
      revalidate({ path: "/open" })
      await new Promise((resolve) => setTimeout(resolve, 20))
    } finally {
      globalThis.fetch = saved.fetch
      if (saved.url === undefined) delete process.env.VERCEL_URL
      else process.env.VERCEL_URL = saved.url
    }
    expect(sent).toEqual(["/open"])
  })

  test("allowQuery comes from the pattern and broader keys only, and defaults to __isr_route so a query is not part of the key", () => {
    const hamur = {
      options: { app: { caseSensitive: true } },
      routeRules: {
        "/blog/**": { isr: 60 },
        "/blog/:slug": { isr: 30, cache: { allowQuery: ["ref"] } },
        "/shop/**": { isr: 60, cache: { allowQuery: true } },
      },
    } as unknown as HamurContext
    const found = Object.fromEntries(isrPatterns(hamur).map(({ pattern, allowQuery }) => [pattern, allowQuery]))
    expect(found).toEqual({ "/blog/**": ["__isr_route"], "/blog/:slug": ["ref", "__isr_route"], "/shop/**": undefined })
  })

  test("a signed request goes to __hamur, past the ISR cache, where allowQuery lets the function see its signature", () => {
    const hamur = {
      options: { app: { caseSensitive: true } },
      routeRules: {
        "/all": { isr: 60, cache: { allowQuery: true } },
        "/listed": { isr: 60, cache: { allowQuery: ["signature", "expires"] } },
        "/half": { isr: 60, cache: { allowQuery: ["signature"] } },
        "/plain": { isr: 60 },
      },
    } as unknown as HamurContext
    const routes = vercelIsrRoutes(hamur, (pattern) => `^${pattern}$`) as Array<{ src: string; dest: string }>
    const has = [
      { type: "query", key: "signature" },
      { type: "query", key: "expires" },
    ]
    for (const path of ["/all", "/listed"])
      expect(routes.filter(({ src }) => new RegExp(src).test(path))).toEqual([
        { src: `^${path}$`, dest: "/__hamur", has },
        { src: `^(?<__isr_route>${path})$`, dest: `${path}-isr?__isr_route=$__isr_route` },
      ] as never)
    for (const path of ["/half", "/plain"])
      expect(routes.filter(({ src }) => new RegExp(src).test(path))).toEqual([
        { src: `^(?<__isr_route>${path})$`, dest: `${path}-isr?__isr_route=$__isr_route` },
      ])
  })

  test("a route whose handler has authorize has no prerender function, under a broader isr too", () => {
    const route = (path: string, authorize?: { action: string }) => ({ path, method: "GET", fn: { authorize } })
    const hamur = {
      options: { app: { caseSensitive: true } },
      routeRules: {
        "/api/**": { isr: 60 },
        "/api/doc": { isr: 60 },
        "/api/open": { isr: 60 },
        "/me/:name": { isr: 60 },
      },
      serverRoutes: [
        route("/api/doc", { action: "view" }),
        route("/api/docs/:id", { action: "view" }),
        route("/api/open"),
        route("/me/:id", { action: "view" }),
      ],
    } as unknown as HamurContext
    const found = isrPatterns(hamur)
    expect(found.filter(({ dest }) => dest !== undefined).map(({ pattern }) => pattern)).toEqual([
      "/api/open",
      "/api/**",
    ])
    const lifted = found.filter(({ dest }) => dest === undefined).map(({ pattern }) => pattern)
    expect(lifted.toSorted()).toEqual(["/api/doc", "/api/docs/*"])
    expect(found.at(-1)!.pattern).toBe("/api/**")
  })

  test("allowQuery names are sorted and de-duplicated as the server keys them", () => {
    const hamur = {
      options: { app: { caseSensitive: true } },
      routeRules: { "/blog/**": { isr: 60, cache: { allowQuery: ["utm", "page", "page"] } } },
    } as unknown as HamurContext
    expect(isrPatterns(hamur).map(({ allowQuery }) => allowQuery)).toEqual([["page", "utm", "__isr_route"]])
  })
})

describe("isr beside an access rule on vercel", () => {
  const basicAuth = { username: "admin", password: "a-literal-password" }
  const ipRestriction = { allow: ["10.0.0.0/8"] }
  const AUTH = { authorization: `Basic ${btoa("admin:a-literal-password")}`, accept: "text/html" }
  const patterns = (routeRules: Record<string, unknown>, caseSensitive = true) =>
    isrPatterns({ routeRules, options: { app: { caseSensitive } } } as unknown as HamurContext).map(
      ({ pattern, dest }) => [pattern, dest],
    )
  const saved = process.env.HAMUR_ISR_BYPASS_TOKEN
  let app: FakeApp
  let out: string
  let routes: Array<Record<string, any>>
  let entry: { fetch(request: Request): Promise<Response> }
  const lines: string[] = []

  beforeAll(async () => {
    // the text exists only once the page has run, so the client's code does not hold it
    const text = (word: string) => `export default () => "<h1>" + ["roster", "of", "${word}"].join("-") + "</h1>";`
    app = await createApp(
      {
        "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
        "app/pages/admin.ts": text("admin"),
        "app/pages/staff.ts": text("staff"),
        "app/pages/blog/[slug].ts": `export default () => "<h1>post</h1>";`,
        "app/pages/[team]/private.ts": text("team"),
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "vercel", routeRules: ${JSON.stringify(
        {
          "/admin": { isr: 60, prerender: true, basicAuth },
          "/staff": { isr: 60, prerender: true, ipRestriction },
          "/blog/**": { isr: 60 },
          "/:team/private": { basicAuth },
          "/start": { isr: 60, rewrite: "/admin" },
        },
      )} }));`,
    )
    const log = console.log
    console.log = (line: string) => void lines.push(line)
    process.env.HAMUR_ISR_BYPASS_TOKEN = "t".repeat(32)
    try {
      await build(await createContext({ rootDir: app.root }))
    } finally {
      console.log = log
      if (saved === undefined) delete process.env.HAMUR_ISR_BYPASS_TOKEN
      else process.env.HAMUR_ISR_BYPASS_TOKEN = saved
    }
    out = join(app.root, ".vercel/output")
    routes = (await Bun.file(join(out, "config.json")).json()).routes
    entry = (await import(join(out, "functions/__hamur.func/index.mjs"))).default
  }, 60_000)

  afterAll(async () => {
    setIsrRevalidator(undefined)
    setDraftBypass(undefined)
    setCdnPurge(undefined)
    await app.cleanup()
  })

  test("a page under the rule has no prerender function, and its text is in no file outside the function", async () => {
    const found = await Array.fromAsync(new Bun.Glob("**/*").scan({ cwd: out, dot: true, onlyFiles: false }))
    const files = found.map((file) => posix(file))
    expect(files.filter((file) => /(admin|staff|start|private)-isr\./.test(file))).toEqual([])
    expect(files).toContain("functions/blog/[...]-isr.prerender-config.json")
    for (const name of files) {
      if (name.startsWith("functions/__hamur") || !(await lstat(join(out, name))).isFile()) continue
      expect([name, (await Bun.file(join(out, name)).text()).includes("roster-of-")]).toEqual([name, false])
    }
  })

  test("config.json sends the paths under the rule to the function before any prerender function", () => {
    const from = routes.findIndex((route) => route.handle === "filesystem") + 1
    const destOf = (path: string) =>
      routes.slice(from).find((route) => route.dest && !route.has && new RegExp(route.src).test(path))?.dest
    for (const path of ["/admin", "/staff", "/start", "/blog/private"])
      expect([path, destOf(path)]).toEqual([path, "/__hamur"])
    expect(destOf("/blog/a")).toBe("/blog/[...]-isr?__isr_route=$__isr_route")
  })

  test("the function answers the page after the rule, and a prerender function's request for it with 404", async () => {
    const get = (path: string, headers: Record<string, string> = AUTH) =>
      entry.fetch(new Request(`http://x${path}`, { headers }))
    expect((await get("/admin", { accept: "text/html" })).status).toBe(401)
    const page = await get("/admin")
    expect([page.status, (await page.text()).includes("roster-of-admin")]).toEqual([200, true])
    for (const path of ["/admin", "/blog/%2e%2e/admin", "//admin", "/%61dmin"]) {
      const answer = await inIsrFunction(() => get(`/blog/[...]-isr?__isr_route=${path}`))
      expect([path, answer.status, await answer.text()]).toEqual([path, 404, "Not Found"])
    }
    const post = await inIsrFunction(() => get("/blog/[...]-isr?__isr_route=/blog/a", { accept: "text/html" }))
    expect([post.status, (await post.text()).includes("<h1>post</h1>")]).toEqual([200, true])
  })

  test("the build names the isr paths under each rule once", () => {
    const said = lines.filter((line) => line.includes("guards isr paths"))
    const rest = "guards isr paths; the server answers them after the rule and the vercel platform keeps no copy:"
    expect(said.toSorted()).toEqual([
      `[hamur] Route rule "/:team/private" basicAuth ${rest} /:team/private`,
      `[hamur] Route rule "/admin" basicAuth ${rest} /admin, /start`,
      `[hamur] Route rule "/staff" ipRestriction ${rest} /staff`,
    ])
  })

  test("the patterns under a rule come first, and one a route cannot hold is read as wider", () => {
    expect(patterns({ "/**": { isr: 60 }, "/admin/**": { basicAuth } })).toEqual([
      ["/admin/**", undefined],
      ["/**", "[...]"],
    ])
    expect(patterns({ "/blog/**": { isr: 60 }, "/blog/:id(\\d+)": { ipRestriction } })).toEqual([
      ["/blog/*", undefined],
      ["/blog/**", "blog/[...]"],
    ])
    expect(patterns({ "/team": { isr: true }, "/team/*": { basicAuth } })).toEqual([["/team", "team"]])
    const cased = { "/admin/x": { isr: 60 }, "/Admin/**": { basicAuth } }
    expect(patterns(cased)).toEqual([["/admin/x", "admin/x"]])
    expect(patterns(cased, false)).toEqual([
      ["/Admin/**", undefined],
      ["/admin/x", undefined],
    ])
    expect(patterns({ "/go/:page": { isr: 60, rewrite: "/:page" }, "/admin": { basicAuth } })).toEqual([
      ["/go/:page", undefined],
    ])
    expect(patterns({ "/blog/**": { isr: 60 }, "POST /blog/x": { basicAuth }, "/admin": { basicAuth } })).toEqual([
      ["/blog/**", "blog/[...]"],
    ])
  })

  test("no route with a cache header matches a path under the rule, however it is written", () => {
    const headers = { "cache-control": "public, s-maxage=60", "cdn-cache-control": "max-age=60", "x-a": "1" }
    const found = vercelRoutes(
      ruleContext({
        "/**": { headers },
        "/admin/**": { ipRestriction },
        "/me": { basicAuth },
        "/_hamur/fn/**": { ipRestriction },
        "/go": { rewrite: "/admin" },
      }),
    ) as Array<Record<string, any>>
    expect(found.filter((route) => route.headers?.["x-a"])).toEqual([
      { src: "^(?:/(.*))?$", headers: { "x-a": "1" }, continue: true, caseSensitive: true },
    ])
    const cached = found.filter((route) => Object.keys(route.headers ?? {}).some((name) => name.includes("cache")))
    const lives = (path: string) =>
      cached.filter(({ src }) => new RegExp(src).test(path)).map((route) => route.headers["cache-control"])
    const guarded = ["/admin", "/admin/", "/admin/x", "/admin/x/_payload.json", "/admin.html", "/me", "/me/", "/go"]
    const files = ["/me.html", "/me/index.html", "/me/_payload.json", "/_hamur/fn/a"]
    const written = [
      "/%61dmin",
      "//admin",
      "/blog/%2e%2e/admin",
      "/blog/../admin",
      "/blog/..%2fadmin",
      "/blog\\..\\admin",
    ]
    for (const path of [...guarded, ...files, ...written]) expect([path, lives(path)]).toEqual([path, []])
    for (const path of ["/", "/blog/a", "/fonts/a.woff2", "/administer", "/me/photo", "/ADMIN/x"])
      expect([path, lives(path)]).toEqual([path, ["public, s-maxage=60"]])
    expect(lives("/_hamur/entry-a1b2c3d4.js")).toEqual(["public, max-age=31536000, immutable", "public, s-maxage=60"])
  })

  test("without caseSensitive a key in another case keeps the cache headers off the paths under a rule", () => {
    const context = ruleContext({
      "/**": { headers: { "cache-control": "public, s-maxage=60" } },
      "/Admin/**": { basicAuth },
    })
    context.options.app.caseSensitive = false
    const cached = (vercelRoutes(context) as Array<Record<string, any>>).filter(
      (route) => route.headers?.["cache-control"],
    )
    expect(cached.some((route) => "caseSensitive" in route)).toBe(false)
    const lives = (path: string) => cached.filter(({ src }) => new RegExp(src, "i").test(path)).length
    expect(["/admin", "/ADMIN/x", "/Admin/x", "/open"].map(lives)).toEqual([0, 0, 0, 1])
  })
})

describe("HAMUR_ISR_BYPASS_TOKEN", () => {
  const saved = process.env.HAMUR_ISR_BYPASS_TOKEN
  afterAll(() => {
    if (saved === undefined) delete process.env.HAMUR_ISR_BYPASS_TOKEN
    else process.env.HAMUR_ISR_BYPASS_TOKEN = saved
  })

  async function builtWith(token: string | undefined): Promise<{ app: FakeApp; warnings: string[] }> {
    const app = await createApp(
      { "app/pages/index.ts": `export default () => "<h1>home</h1>";` },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "vercel", routeRules: { "/**": { isr: 60 } } }));`,
    )
    if (token === undefined) delete process.env.HAMUR_ISR_BYPASS_TOKEN
    else process.env.HAMUR_ISR_BYPASS_TOKEN = token
    const warnings: string[] = []
    const warn = console.warn
    console.warn = (line: string) => void warnings.push(line)
    try {
      await build(await createContext({ rootDir: app.root }))
    } catch (error) {
      await app.cleanup()
      throw error
    } finally {
      console.warn = warn
    }
    return { app, warnings }
  }

  test("one shorter than 32 characters fails the build", async () => {
    await expect(builtWith("x".repeat(12))).rejects.toThrow(
      "HAMUR_E2151 HAMUR_ISR_BYPASS_TOKEN must be at least 32 characters (got 12)",
    )
  })

  test("unset, the build generates one, warns, and keeps it out of static/", async () => {
    const { app, warnings } = await builtWith(undefined)
    try {
      expect(warnings.filter((line) => line.includes("HAMUR_ISR_BYPASS_TOKEN"))).toEqual([
        "[hamur] " +
          diagnostic(
            "HAMUR_W2053",
            "HAMUR_ISR_BYPASS_TOKEN is not set; this build generated one, so only its own functions can revalidate its ISR pages",
          ),
      ])
      const out = join(app.root, ".vercel/output")
      const { bypassToken } = await Bun.file(join(out, "functions/[...]-isr.prerender-config.json")).json()
      expect(bypassToken).toMatch(/^[A-Za-z0-9_-]{43}$/)
      const statics = (await readdir(join(out, "static"), { recursive: true })).filter((file) =>
        /\.(js|html|json)$/.test(file),
      )
      for (const file of statics) expect(await Bun.file(join(out, "static", file)).text()).not.toContain(bypassToken)
    } finally {
      await app.cleanup()
    }
  })
})

describe('vercel.runtime "bun"', () => {
  let app: FakeApp

  beforeAll(async () => {
    app = await createApp(
      { "app/pages/index.ts": `export default () => "<h1>home</h1>";` },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "vercel", vercel: { runtime: "bun", functions: { maxDuration: 30, runtime: "x", bunVersion: "9" } } }));`,
    )
    await build(await createContext({ rootDir: app.root }))
  })

  afterAll(() => app.cleanup())

  test(".vc-config.json carries the bun runtime and no Node launcher; vercel.functions keeps the preset's own keys", async () => {
    expect(await Bun.file(join(app.root, ".vercel/output/functions/__hamur.func/.vc-config.json")).json()).toEqual({
      maxDuration: 30,
      runtime: "bun1.x",
      bunVersion: "1.x",
      handler: "index.mjs",
      supportsResponseStreaming: true,
    })
  })

  test("config.json is the same Build Output config as on node", async () => {
    expect((await Bun.file(join(app.root, ".vercel/output/config.json")).json()).version).toBe(3)
  })

  test("the server is built for bun and calls Bun.serve at load", async () => {
    const source = await Bun.file(join(app.root, ".vercel/output/functions/__hamur.func/index.mjs")).text()
    expect(source).toContain("Bun.serve(")
  })
})

const ruleContext = (routeRules: unknown, extra: Record<string, unknown> = {}) =>
  ({
    tasks: [],
    routeRules,
    ...extra,
    options: {
      app: { baseURL: "/", buildAssetsDir: "/_hamur/", caseSensitive: true },
      routeRules: {},
      scheduledTasks: {},
      tasks: { runOnStart: [] },
      server: { securityHeaders: {}, csp: resolveCsp(false) },
    },
  }) as unknown as HamurContext

test("only a file whose name holds a hash is immutable, never an answer of the function below /_hamur/", () => {
  const hash = "0123456789abcdef"
  const files = [
    "entry-1a2b3c4d.js",
    `${hash}.css`,
    `payload/${hash}.json`,
    `og/${hash}.png`,
    `manifest/${hash}/blog.json`,
    `params/${hash}/blog.json`,
    `chunks/${hash}/entry.json`,
    `chunks/${hash}/islands/vue.json`,
    "image/v_1a2b3c4d,w_640/img/a.png.webp",
    "image/w_640/_hamur/photo-1a2b3c4d.jpg.webp",
  ]
  const answers = [
    "openapi.json",
    "api-docs",
    "health",
    `fn/${hash}`,
    `fn/${hash}/${hash}.json`,
    "components/Counter",
    "image/w_640/_https/example.com/a.png.webp",
  ]
  for (const rules of [{}, { "/admin/**": { ipRestriction: { allow: ["10.0.0.0/8"] } } }]) {
    for (const routes of [vercelRoutes(ruleContext(rules)), edgeOneRoutes(ruleContext(rules))]) {
      const sources = (routes as Array<{ src: string; headers?: Record<string, string> }>)
        .filter((route) => route.headers?.["cache-control"] === "public, max-age=31536000, immutable")
        .map((route) => new RegExp(route.src))
      const immutable = (path: string) => sources.some((source) => source.test(`/_hamur/${path}`))
      expect(files.filter((path) => !immutable(path))).toEqual([])
      expect(answers.filter(immutable)).toEqual([])
    }
  }
})

/** The routes between `{ handle: "filesystem" }` and the function's catch-all. */
const cdnRoutes = (routeRules: unknown, extra?: Record<string, unknown>) => {
  const routes = vercelRoutes(ruleContext(routeRules, extra)) as Array<Record<string, unknown>>
  const from = routes.findIndex((route) => route.handle === "filesystem") + 1
  return routes.slice(
    from,
    routes.findIndex((route) => route.dest === "/__hamur"),
  )
}

test("a proxy rule with an absolute https target is a CDN route after the files, with a path, ** and params; any other stays in the function", () => {
  const destOf = (route: Record<string, unknown> | undefined) => route?.dest
  expect(cdnRoutes({ "/ext": { proxy: "https://example.com/" } })).toEqual([
    { src: "^/ext/?$", caseSensitive: true, dest: "https://example.com/" },
  ])
  expect(destOf(cdnRoutes({ "/docs/**": { proxy: "https://docs.example.com/**" } })[0])).toBe(
    "https://docs.example.com/$1",
  )
  expect(destOf(cdnRoutes({ "/docs/**": { proxy: "https://x.example.com/docs/**" } })[0])).toBe(
    "https://x.example.com/docs/$1",
  )
  expect(destOf(cdnRoutes({ "/a/:id": { proxy: "https://example.com/items/:id" } })[0])).toBe(
    "https://example.com/items/$1",
  )
  expect(destOf(cdnRoutes({ "/a/:id/**": { proxy: "https://example.com/:id/files/**" } })[0])).toBe(
    "https://example.com/$1/files/$2",
  )
  expect(cdnRoutes({ "/a/**": { proxy: "/internal/**" } })).toEqual([])
  expect(cdnRoutes({ "/a": { proxy: "//other.example.com/x" } })).toEqual([])
  expect(cdnRoutes({ "/a": { proxy: "http://example.com/" } })).toEqual([])
  expect(cdnRoutes({ "/a": { proxy: "https://example.com/?k=1" } })).toEqual([])
  expect(cdnRoutes({ "/a/:id?": { proxy: "https://example.com/:id" } })).toEqual([])
  expect(cdnRoutes({ "GET /a": { proxy: "https://example.com/" } })).toEqual([])
  expect(cdnRoutes({ "/a": { proxy: "https://example.com/", basicAuth: { username: "u", password: "p" } } })).toEqual(
    [],
  )
  expect(cdnRoutes({ "/a": { proxy: "https://example.com/", headers: { "x-a": "1" } } })).toEqual([])
  expect(cdnRoutes({ "/a": { proxy: "https://example.com/", cors: true } })).toEqual([])
  expect(
    cdnRoutes({ "/**": { basicAuth: { username: "u", password: "p" } }, "/a": { proxy: "https://example.com/" } }),
  ).toEqual([])
  expect(
    cdnRoutes({
      "/a/**": { proxy: "https://example.com/**" },
      "/a/private/**": { ipRestriction: { deny: ["1.2.3.4"] } },
    }),
  ).toEqual([])
  expect(cdnRoutes({ "/a": { proxy: "https://example.com/" }, "/b": { headers: { "x-b": "1" } } })).toEqual([
    { src: "^/a/?$", caseSensitive: true, dest: "https://example.com/" },
  ])
  expect(
    cdnRoutes({ "/a/**": { proxy: "https://one.example.com/**" }, "/a/b": { proxy: "https://two.example.com/" } }).map(
      (route) => route.dest,
    ),
  ).toEqual(["https://two.example.com/", "https://one.example.com/$1"])
})

test("a filled segment the function refuses with 400 matches no CDN route, so the function answers it", () => {
  const [route] = cdnRoutes({ "/docs/**": { proxy: "https://x.example.com/docs/**" } })
  const src = new RegExp(String(route!.src))
  const filled = (path: string) => src.exec(path)?.[1]
  expect(filled("/docs/a/b")).toBe("a/b")
  expect(filled("/docs/a/")).toBe("a/")
  expect(src.test("/docs")).toBe(true)
  for (const path of ["/docs/../admin", "/docs/a/../../x", "/docs/%2e%2E/x", "/docs/./x", "/docs/a//b", "/docs//x"])
    expect([path, src.test(path)]).toEqual([path, false])
  for (const path of ["/docs/a%2Fb", "/docs/a%5cb", "/docs/a\\b", "/docs/%zz"])
    expect([path, src.test(path)]).toEqual([path, false])
  const one = new RegExp(String(cdnRoutes({ "/a/:id": { proxy: "https://example.com/:id" } })[0]!.src))
  expect(one.exec("/a/42")?.[1]).toBe("42")
  expect(one.test("/a/..")).toBe(false)
})

test("a redirect that keeps the request query is a CDN route after the files; Vercel appends the query, so one that drops it stays in the function", () => {
  expect(cdnRoutes({ "/old/**": { redirect: { to: "/new/**", status: 308 } } })).toEqual([
    { src: "^/old/?$", caseSensitive: true, status: 308, headers: { location: "/new" } },
    { src: expect.stringMatching(/^\^\/old\(/), caseSensitive: true, status: 308, headers: { location: "/new/$1" } },
  ])
  expect(cdnRoutes({ "/old/:id/**": { redirect: "/new/:id/**" } }).map((route) => route.headers)).toEqual([
    { location: "/new/$1" },
    { location: "/new/$1/$2" },
  ])
  expect(cdnRoutes({ "/old/:id": { redirect: "https://example.com/new/:id" } })).toEqual([
    { src: expect.any(String), caseSensitive: true, status: 307, headers: { location: "https://example.com/new/$1" } },
  ])
  expect(cdnRoutes({ "/old/**": { redirect: "/日本/**" } })).toEqual([
    { src: "^/old/?$", caseSensitive: true, status: 307, headers: { location: "/%E6%97%A5%E6%9C%AC" } },
    { src: expect.any(String), caseSensitive: true, status: 307, headers: { location: "/%E6%97%A5%E6%9C%AC/$1" } },
  ])
  expect(cdnRoutes({ "/install.sh": { redirect: { to: "https://example.com/install.sh", status: 302 } } })).toEqual([])
  expect(cdnRoutes({ "/old": { redirect: "/new" } })).toEqual([])
  expect(cdnRoutes({ "/old/**": { redirect: "/new/**?from=old" } })).toEqual([])
  expect(cdnRoutes({ "/old/**": { redirect: "/new/**" }, "/old/special": { redirect: "/special" } })).toEqual([])
  expect(
    cdnRoutes({ "/old/**": { redirect: "/new/**" }, "POST /old/x": { rateLimit: { limit: 1, window: 60 } } }),
  ).toEqual([])
})

test("a same-origin rewrite is a CDN route that checks the files under app.baseURL and goes on to the function on a miss", () => {
  expect(cdnRoutes({ "/docs/**": { rewrite: "/**" } })).toEqual([
    { src: "^/docs/?$", caseSensitive: true, dest: "/", check: true },
    {
      src: expect.stringMatching(/^\^\/docs\(/),
      caseSensitive: true,
      dest: "/$1",
      check: true,
    },
  ])
  expect(cdnRoutes({ "/blog/:slug": { rewrite: "/posts/:slug" } })[0]).toMatchObject({ dest: "/posts/$1", check: true })
  expect(cdnRoutes({ "/a": { rewrite: "/b?x=1" } })).toEqual([])
  expect(
    cdnRoutes({ "/a/**": { rewrite: "/b/**" }, "/b/**": { basicAuth: { username: "u", password: "p" } } }),
  ).toEqual([])
  const based = ruleContext({ "/docs/**": { rewrite: "/**" } })
  based.options.app.baseURL = "/app/"
  const routes = vercelRoutes(based) as Array<Record<string, unknown>>
  expect(routes.filter((route) => route.check).map((route) => route.dest)).toEqual(["/app/", "/app/$1"])
})

test("app.trailingSlash gives the prerendered pages their form before the files, in as few routes as their length allows", () => {
  const routesOf = (trailingSlash: string, pages: PrerenderedPage[], baseURL = "/", files = false) => {
    const context = ruleContext({})
    Object.assign(context.options.app, { trailingSlash, baseURL })
    const routes = vercelRoutes(context, new Map(), files, pages) as Array<Record<string, any>>
    return routes
      .slice(
        0,
        routes.findIndex((route) => route.handle === "filesystem"),
      )
      .filter((route) => route.status)
  }
  const page = (path: string, file = `${path.slice(1)}/index.html`) => ({ path, status: 200, file })
  const pages = [page("/", "index.html"), page("/about"), page("/v1.0"), page("/feed.xml", "feed.xml")]
  for (const files of [false, true])
    expect(routesOf("redirect", pages, "/", files)).toEqual([
      { src: String.raw`^(/about|/v1\.0)/$`, caseSensitive: true, status: 308, headers: { location: "$1" } },
    ])
  expect(routesOf("always", pages, "/app/")).toEqual([
    { src: "^/app(/about)$", caseSensitive: true, status: 308, headers: { location: "/app$1/" } },
  ])
  expect(routesOf("ignore", pages)).toEqual([])
  const many = Array.from({ length: 500 }, (_, index) => page(`/page-${index}`))
  const routes = routesOf("redirect", many)
  expect(routes.length).toBeGreaterThan(1)
  expect(routes.every(({ src }) => src.length <= 4096)).toBe(true)
  for (const { path } of many) expect(routes.filter(({ src }) => new RegExp(src).test(`${path}/`))).toHaveLength(1)
})

test("CDN routes keep the function's order: redirects, then rewrites, then proxies, each most specific first", () => {
  const routes = cdnRoutes({
    "/**": { proxy: "https://up.example.com/**" },
    "/docs/**": { rewrite: "/**" },
    "/docs/old/**": { redirect: { to: "/docs/new/**", status: 308 } },
  })
  expect(routes.map((route) => (route.status ? "redirect" : route.check ? "rewrite" : "proxy"))).toEqual([
    "redirect",
    "redirect",
    "rewrite",
    "rewrite",
    "proxy",
  ])
  expect(cdnRoutes({ "/**": { redirect: "/x" }, "/docs/**": { rewrite: "/**" } })).toEqual([])
})

test("a conditional key's target entries are CDN routes with has and missing when every entry can be written", () => {
  const routes = cdnRoutes({
    "/docs/**": [
      { when: { has: [{ type: "host", value: "docs\\.example\\.com" }] }, rewrite: "/**" },
      { proxy: "https://www.example.com/docs/**" },
    ],
  })
  expect(routes).toEqual([
    {
      src: "^/docs/?$",
      caseSensitive: true,
      has: [{ type: "host", value: "^(?:docs\\.example\\.com)$" }],
      dest: "/",
      check: true,
    },
    {
      src: expect.any(String),
      caseSensitive: true,
      has: [{ type: "host", value: "^(?:docs\\.example\\.com)$" }],
      dest: "/$1",
      check: true,
    },
    {
      src: expect.any(String),
      caseSensitive: true,
      missing: [{ type: "host", value: "^(?:docs\\.example\\.com)$" }],
      dest: "https://www.example.com/docs/$1",
    },
  ])
  expect(
    cdnRoutes({
      "/t/**": [
        {
          when: { has: [{ type: "host", value: "(?<tenant>[a-z]+)\\.example\\.com" }] },
          proxy: "https://up.example.com/:tenant/**",
        },
      ],
    }),
  ).toEqual([])
})

test("a target that starts with env() is a CDN route when the entry is static, and stays in the function when it is read at start", () => {
  const rules = {
    "/docs/**": { proxy: "{env:DOCS_URL}/docs/**" },
    "/install/**": { redirect: "{env:DOCS_URL}/install/**" },
  }
  expect(cdnRoutes(rules)).toEqual([])
  const known = cdnRoutes(rules, { env: { declarations: [], staticValues: { DOCS_URL: "https://docs.example.com/" } } })
  expect(known.map((route) => route.dest ?? (route.headers as Record<string, string>).location)).toEqual([
    "https://docs.example.com/install",
    "https://docs.example.com/install/$1",
    "https://docs.example.com/docs/$1",
  ])
  expect(() => cdnRoutes(rules, { env: { declarations: [], staticValues: { DOCS_URL: "docs.example.com" } } })).toThrow(
    /^HAMUR_E2482 Route rule "\/(docs|install)\/\*\*" (proxy|redirect) reads env "DOCS_URL", whose value is not an absolute URL/,
  )
})

test("vercel-static writes the rewrite and proxy routes after the files and warns for a rewrite no route carries", () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const context = ruleContext({
      "/docs/**": { rewrite: "/**" },
      "/ext/**": { proxy: "https://example.com/**" },
      "/q": { rewrite: "/b?x=1" },
    })
    const routes = vercelRoutes(context, new Map(), true) as Array<Record<string, unknown>>
    const files = routes.findIndex((route) => route.handle === "filesystem")
    expect(routes.slice(files + 1).map((route) => route.dest)).toEqual(["/", "/$1", "https://example.com/$1"])
    expect(routes.some((route) => route.dest === "/__hamur")).toBe(false)
  } finally {
    warn.mockRestore()
  }
})

test("Vercel matches a src in any case unless its route says caseSensitive, so every route says it for an app that is", () => {
  const rules = {
    "/API/**": { proxy: "https://up.example.com/**" },
    "/Old/**": { redirect: "/new/**" },
  }
  const guards = { "/api/admin/**": { basicAuth: { username: "u", password: "p" } } }
  const routesOf = (caseSensitive: boolean, files: boolean) => {
    const context = ruleContext({ ...rules, ...guards })
    context.options.app.caseSensitive = caseSensitive
    return vercelRoutes(context, new Map([["admin", ["/admin"]]]), files) as Array<Record<string, unknown>>
  }
  const log = spyOn(console, "log").mockImplementation(() => {})
  try {
    for (const files of [false, true]) {
      const exact = routesOf(true, files).filter((route) => route.src !== undefined)
      expect(exact.some((route) => route.dest === "https://up.example.com/$1")).toBe(true)
      expect(exact.every((route) => route.caseSensitive === true)).toBe(true)
      const folded = routesOf(false, files)
      expect(folded.some((route) => "caseSensitive" in route)).toBe(false)
      expect(folded.some((route) => route.dest === "https://up.example.com/$1")).toBe(false)
    }
  } finally {
    log.mockRestore()
  }
})
