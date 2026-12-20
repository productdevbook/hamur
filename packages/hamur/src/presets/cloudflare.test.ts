import { afterAll, beforeAll, describe, expect, spyOn, test } from "bun:test"
import { readdir, rm } from "node:fs/promises"
import { join, resolve } from "node:path"
import { createApp, publicDotfiles, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import type { HamurConfig } from "../config/types.ts"
import { stringify } from "../shared/serialize.ts"
import { createEvent } from "../server/event.ts"
import { setRequestScopedFlights } from "../server/in-flight.ts"
import { presence, presenceMembers } from "../server/presence.ts"
import { HamurError } from "../app/error.ts"
import {
  publish,
  subscribe,
  type SocketBinding,
  type WebSocketHooks,
  type WebSocketOptions,
  type WebSocketPeer,
} from "../server/websocket.ts"
import serve, {
  encodeTopicMessage,
  SOCKET_HEADER,
  socketHeader,
  socketObject,
  topicMessageReader,
  type WorkersHandler,
  type WorkersSocket,
} from "./cloudflare.ts"
import { COMPATIBILITY_DATE } from "./output.ts"
import {
  durableBinding,
  durableObjects,
  socketObjectConfig,
  globsIntersect,
  moduleRules,
  workerFirstPatterns,
} from "./cloudflare-output.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { HAMUR_E2154 } from "../shared/diagnostics/server/HAMUR_E2154.ts"
import { HAMUR_E2155 } from "../shared/diagnostics/server/HAMUR_E2155.ts"
import { HAMUR_E2156 } from "../shared/diagnostics/server/HAMUR_E2156.ts"
import { cloudflareKV, cloudflareR2 } from "../storage/index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

afterAll(() => setRequestScopedFlights(false))

describe("the cloudflare preset output", () => {
  let app: FakeApp
  let worker: {
    fetch(request: Request, env?: unknown, ctx?: { waitUntil(promise: Promise<unknown>): void }): Promise<Response>
  }

  beforeAll(async () => {
    app = await createApp(
      {
        "package.json": JSON.stringify({ name: "@acme/My_Shop", type: "module" }),
        "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
        "public/robots.txt": "User-agent: *\n",
        "public/.env": "SECRET=1",
        "public/.git/config": "[core]",
        "public/a/.hidden": "x",
        "public/.well-known/security.txt": "Contact: mailto:a@example.com\n",
        "/api/ip": `import { getRequestIP } from "hamur/server";
export default (event) => ({ ip: getRequestIP(event) ?? null });`,
        "/api/env": `export default (event) => {
  event.waitUntil(Promise.resolve("later"));
  return { name: event.runtime.name, greeting: event.runtime.env?.GREETING ?? null };
};`,
        "/api/runtime": `export default (event) => ({ ctx: typeof event.runtime.ctx?.waitUntil === "function", caches: typeof event.runtime.caches?.open === "function" });`,
        "/api/log": `export default (event) => { event.log.info("cf info", { n: 1 }); return "ok"; };`,
        "plugin sink": `export default (server) => {
  server.addLogSink({ write() {}, flush: async () => void (globalThis.__cfFlushes = (globalThis.__cfFlushes ?? 0) + 1) });
};`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare", server: { health: true } }));`,
    )
    await build(await createContext({ rootDir: app.root }))
    worker = (await import(join(app.root, ".output/server/index.mjs"))).default
  })

  afterAll(() => app.cleanup())

  test("wrangler.json names the worker, its module and public/ as the assets binding, served without a trailing-slash redirect", async () => {
    expect(await Bun.file(join(app.root, ".output/wrangler.json")).json()).toEqual({
      name: "my-shop",
      main: "server/index.mjs",
      compatibility_date: COMPATIBILITY_DATE,
      compatibility_flags: ["nodejs_compat"],
      no_bundle: true,
      assets: {
        html_handling: "drop-trailing-slash",
        not_found_handling: "none",
        directory: "public",
        binding: "ASSETS",
      },
    })
    expect(await Bun.file(join(app.root, ".output/public/robots.txt")).text()).toBe("User-agent: *\n")
    expect((await readdir(join(app.root, ".output/public/_hamur"))).some((file) => file.endsWith(".js"))).toBe(true)
  })

  test("public/ dotfiles are not in the assets directory; .well-known/ is", async () => {
    expect(await publicDotfiles(join(app.root, ".output/public"))).toEqual([])
    expect(await Bun.file(join(app.root, ".output/public/.well-known/security.txt")).exists()).toBe(true)
  })

  test("the worker is one module without node:fs static serving", async () => {
    const files = await readdir(join(app.root, ".output/server"))
    expect(files).not.toContain("chunks")
    const code = await Bun.file(join(app.root, ".output/server/index.mjs")).text()
    expect(code).not.toMatch(/node:fs|createReadStream/)
    expect(code).not.toMatch(/^import\b/m)
    expect((await worker.fetch(new Request("http://x/robots.txt"))).status).toBe(404)
  })

  test("getRequestIP is the cf-connecting-ip header", async () => {
    const ip = async (headers?: HeadersInit) =>
      (await (await worker.fetch(new Request("http://x/api/ip", { headers }))).json()) as { ip: string | null }
    expect(await ip({ "cf-connecting-ip": "203.0.113.9" })).toEqual({ ip: "203.0.113.9" })
    expect(await ip()).toEqual({ ip: null })
  })

  test("fetch(request, env, ctx) hands env and waitUntil to the event", async () => {
    const waited: unknown[] = []
    const response = await worker.fetch(
      new Request("http://x/api/env"),
      { GREETING: "merhaba" },
      { waitUntil: (promise) => waited.push(promise) },
    )
    expect(await response.json()).toEqual({ name: "cloudflare", greeting: "merhaba" })
    expect(await Promise.all(waited)).toContain("later")
    expect(await (await worker.fetch(new Request("http://x/"))).text()).toContain("<h1>home</h1>")
  })

  test("event.runtime carries the call's ctx and globalThis.caches", async () => {
    const caches = { open: async () => ({}) }
    const original = Object.getOwnPropertyDescriptor(globalThis, "caches")
    Object.defineProperty(globalThis, "caches", { value: caches, configurable: true, writable: true })
    try {
      const ctx = { waitUntil: () => {} }
      const response = await worker.fetch(new Request("http://x/api/runtime"), {}, ctx)
      expect(await response.json()).toEqual({ ctx: true, caches: true })
    } finally {
      if (original) Object.defineProperty(globalThis, "caches", original)
      else delete (globalThis as { caches?: unknown }).caches
    }
  })

  test("with JSON format console.log receives the record as an object, and ctx.waitUntil the sinks' flush after a request that logged", async () => {
    const flushes = () => (globalThis as { __cfFlushes?: number }).__cfFlushes ?? 0
    const log = spyOn(console, "log").mockImplementation(() => {})
    try {
      const quiet: Promise<unknown>[] = []
      await worker.fetch(new Request("http://x/api/ip"), {}, { waitUntil: (promise) => quiet.push(promise) })
      await Promise.all(quiet)
      const before = flushes()
      const waited: Promise<unknown>[] = []
      const response = await worker.fetch(
        new Request("http://x/api/log"),
        {},
        { waitUntil: (promise) => waited.push(promise) },
      )
      expect(await response.text()).toBe("ok")
      expect(log.mock.calls).toEqual([
        [
          {
            time: expect.any(String),
            level: "info",
            msg: "cf info",
            reqId: response.headers.get("x-request-id"),
            n: 1,
          },
        ],
      ])
      await Promise.all(waited)
      expect([before, flushes()]).toEqual([0, 1])
    } finally {
      log.mockRestore()
    }
  })

  test('server.health answers 200 {"status":"ok"} once the plugins have run, and 405 for another method', async () => {
    await worker.fetch(new Request("http://x/api/ip"))
    const response = await worker.fetch(new Request("http://x/_hamur/health"))
    expect([response.status, response.headers.get("cache-control"), await response.json()]).toEqual([
      200,
      "no-store",
      { status: "ok" },
    ])
    const post = await worker.fetch(new Request("http://x/_hamur/health", { method: "POST" }))
    expect([post.status, post.headers.get("allow")]).toEqual([405, "GET, HEAD"])
  })
})

/** A server route whose body ends 30 ms after its first chunk, a storage read, and a server plugin with a memory span exporter. */
const TRACED_FILES = {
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
}

describe("the cloudflare entry flushes spans through ctx.waitUntil", () => {
  let app: FakeApp
  let worker: {
    fetch(request: Request, env?: unknown, ctx?: { waitUntil(promise: Promise<unknown>): void }): Promise<Response>
  }

  beforeAll(async () => {
    app = await createApp(
      TRACED_FILES,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare", server: { tracing: { sample: 1, otlp: false } } }));`,
    )
    await build(await createContext({ rootDir: app.root }))
    worker = (await import(join(app.root, ".output/server/index.mjs"))).default
  })

  afterAll(() => app.cleanup())

  test("the response resolves before the exporter is called; the promise ctx.waitUntil got resolves after it has the request's spans", async () => {
    const exported = () => (globalThis as { __spans?: string[] }).__spans ?? []
    const waited: Promise<unknown>[] = []
    const response = await worker.fetch(
      new Request("http://x/api/slow"),
      {},
      { waitUntil: (promise) => waited.push(promise) },
    )
    expect(exported()).toEqual([])
    expect(waited.length).toBeGreaterThan(0)
    expect(await response.text()).toBe("ab")
    await Promise.all(waited)
    expect([...exported()].sort()).toEqual([
      "GET /api/slow",
      "function handlers/route_api_slow.ts#route_api_slow",
      "handler /api/slow",
      "storage.getItem data",
    ])
  })
})

describe("the deploy hint", () => {
  test("a cloudflare build logs the wrangler command once", async () => {
    const app = await createApp(
      { "app/pages/index.ts": `export default () => "<h1>home</h1>";` },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare" }));`,
    )
    const lines: string[] = []
    const log = console.log
    console.log = (line: string) => void lines.push(line)
    try {
      await build(await createContext({ rootDir: app.root }))
    } finally {
      console.log = log
      await app.cleanup()
    }
    expect(lines.filter((line) => line.includes("Deploy with"))).toEqual([
      "[hamur] Deploy with: wrangler deploy --config .output/wrangler.json",
    ])
  })
})

describe("an app-level wrangler config", () => {
  let app: FakeApp
  const output = () => join(app.root, ".output/wrangler.json")
  const rebuild = async () => build(await createContext({ rootDir: app.root }))

  beforeAll(async () => {
    app = await createApp(
      {
        "package.json": JSON.stringify({ name: "shop", type: "module" }),
        "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
        "wrangler.jsonc": `{
  // bindings added by hand
  "name": "my-own-name",
  "main": "src/other.ts",
  "compatibility_date": "2020-01-01",
  "compatibility_flags": ["global_fetch_strictly_public"],
  "kv_namespaces": [{ "binding": "CACHE", "id": "abc123" }],
  "vars": { "GREETING": "hi" },
  "assets": { "directory": "static", "html_handling": "none" },
}`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare" }));`,
    )
  })

  afterAll(() => app.cleanup())

  test("hand-added keys survive every rebuild and the preset's keys win", async () => {
    for (let i = 0; i < 2; i++) {
      await rebuild()
      expect(await Bun.file(output()).json()).toEqual({
        name: "my-own-name",
        main: "server/index.mjs",
        compatibility_date: COMPATIBILITY_DATE,
        compatibility_flags: ["nodejs_compat", "global_fetch_strictly_public"],
        no_bundle: true,
        assets: { directory: "public", binding: "ASSETS", html_handling: "none", not_found_handling: "none" },
        kv_namespaces: [{ binding: "CACHE", id: "abc123" }],
        vars: { GREETING: "hi" },
      })
    }
  })

  test("wrangler.json is read too, and invalid JSON fails the build with the file name", async () => {
    await rm(join(app.root, "wrangler.jsonc"))
    await app.write("wrangler.json", `{"kv_namespaces":[{"binding":"K","id":"1"}]}`)
    await rebuild()
    expect((await Bun.file(output()).json()).kv_namespaces).toEqual([{ binding: "K", id: "1" }])
    await app.write("wrangler.json", "{")
    await expect(rebuild()).rejects.toThrow("Cannot parse the wrangler config wrangler.json")
  })
})

test("moduleRules adds the .mjs rule after the app's rules, unless the app has an ESModule rule", () => {
  const esm = { type: "ESModule", globs: ["**/*.mjs"] }
  expect(moduleRules(undefined)).toEqual([esm])
  const text = { type: "Text", globs: ["**/*.md"] }
  expect(moduleRules([text])).toEqual([text, esm])
  const own = { type: "ESModule", globs: ["**/*.js"] }
  expect(moduleRules([text, own])).toEqual([text, own])
})

describe("the paths of an app-level wrangler config", () => {
  const config = `{
  "main": "src/other.ts",
  "tsconfig": "tsconfig.worker.json",
  "build": { "cwd": "worker", "watch_dir": ["worker/src", "../layer/src"] },
  "text_blobs": { "NOTICE": "notice.txt" },
  "d1_databases": [
    { "binding": "DB", "database_id": "a", "migrations_dir": "migrations" },
    { "binding": "SHARED", "database_id": "b", "migrations_dir": "../layer/migrations", "migrations_pattern": "../layer/migrations/*.sql" },
    { "binding": "ABS", "database_id": "c", "migrations_dir": "/srv/migrations" },
  ],
  "containers": [{ "class_name": "Box", "image": "./Dockerfile", "image_build_context": "." }, { "class_name": "Remote", "image": "registry.cloudflare.com/acct/img:1" }],
}`

  const built = async (preset: string) => {
    const app = await createApp(
      {
        "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
        "wrangler.jsonc": config,
        Dockerfile: "FROM scratch\n",
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)} }));`,
    )
    await build(await createContext({ rootDir: app.root }))
    const output = (await Bun.file(join(app.root, ".output/wrangler.json")).json()) as Record<string, any>
    return { app, output, fromOutput: (path: string) => resolve(app.root, ".output", path) }
  }

  for (const preset of ["cloudflare", "cloudflare-static"]) {
    test(`${preset} points every relative path at the folder it named`, async () => {
      const { app, output, fromOutput } = await built(preset)
      try {
        expect(output.d1_databases[0].migrations_dir).toBe("../migrations")
        expect(fromOutput(output.d1_databases[0].migrations_dir)).toBe(join(app.root, "migrations"))
        expect(fromOutput(output.d1_databases[1].migrations_dir)).toBe(resolve(app.root, "../layer/migrations"))
        expect(fromOutput(output.d1_databases[1].migrations_pattern.replace("/*.sql", ""))).toBe(
          resolve(app.root, "../layer/migrations"),
        )
        expect(output.d1_databases[2].migrations_dir).toBe("/srv/migrations")
        expect(fromOutput(output.tsconfig)).toBe(join(app.root, "tsconfig.worker.json"))
        expect(fromOutput(output.build.cwd)).toBe(join(app.root, "worker"))
        expect(output.build.watch_dir.map(fromOutput)).toEqual([
          join(app.root, "worker/src"),
          resolve(app.root, "../layer/src"),
        ])
        expect(fromOutput(output.text_blobs.NOTICE)).toBe(join(app.root, "notice.txt"))
        expect(fromOutput(output.containers[0].image)).toBe(join(app.root, "Dockerfile"))
        expect(fromOutput(output.containers[0].image_build_context)).toBe(app.root)
        expect(output.containers[1].image).toBe("registry.cloudflare.com/acct/img:1")
      } finally {
        await app.cleanup()
      }
    })
  }
})

describe("a wrangler.toml", () => {
  test("its bindings reach .output/wrangler.json, and a parse failure names the file", async () => {
    const app = await createApp(
      {
        "app/pages/index.ts": `export default () => "home";`,
        "wrangler.toml": `name = "from-toml"\n\n[[kv_namespaces]]\nbinding = "K"\nid = "1"\n\n[vars]\nGREETING = "hi"\n`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare" }));`,
    )
    try {
      await build(await createContext({ rootDir: app.root }))
      const config = await Bun.file(join(app.root, ".output/wrangler.json")).json()
      expect(config).toMatchObject({
        name: "from-toml",
        kv_namespaces: [{ binding: "K", id: "1" }],
        vars: { GREETING: "hi" },
      })
      await app.write("wrangler.toml", "name = ")
      await expect(createContext({ rootDir: app.root })).rejects.toThrow(
        "Cannot parse the wrangler config wrangler.toml: ",
      )
    } finally {
      await app.cleanup()
    }
  })
})

describe("the cloudflare runtime config", () => {
  test("without cloudflare:workers, an env reference resolves from the first request's env; plugins, routes and useRuntimeConfig() without an event see it, HAMUR_<KEY> changes nothing, and a later request's env changes nothing", async () => {
    const app = await createApp(
      {
        "app/env.ts": `import { defineEnv } from "hamur";\nexport default defineEnv({ API_SECRET: {} });\n`,
        "server/utils/config.ts": `import { useRuntimeConfig } from "hamur/server";
export const read = () => useRuntimeConfig();`,
        "plugin config": `export default (server) => { globalThis.__cfPluginSecret = server.runtimeConfig.apiSecret; };`,
        "/api/config": `import { read } from "../utils/config.ts";
export default () => ({ config: read(), plugin: globalThis.__cfPluginSecret });`,
      },
      `import { env } from "hamur";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare", runtimeConfig: { apiSecret: env("API_SECRET"), public: {} } }));`,
    )
    try {
      await build(await createContext({ rootDir: app.root }))
      process.env.API_SECRET = "at-load"
      const worker = (await import(join(app.root, ".output/server/index.mjs"))).default as {
        fetch(request: Request, env?: unknown): Promise<Response>
      }
      const first = await worker.fetch(new Request("http://x/api/config"), {
        API_SECRET: "first-env",
        HAMUR_API_SECRET: "ignored",
        DB: {},
      })
      expect(await first.json()).toEqual({ config: { apiSecret: "first-env", public: {} }, plugin: "first-env" })
      const second = await worker.fetch(new Request("http://x/api/config"), { API_SECRET: "second-env" })
      expect(((await second.json()) as { plugin: string }).plugin).toBe("first-env")
    } finally {
      delete process.env.API_SECRET
      await app.cleanup()
    }
  }, 60_000)
})

describe("compatibility_date, cloudflare.env and the deploy config", () => {
  test("a segment Cloudflare writes another way than browsers do is listed in both", () => {
    expect(workerFirstPatterns("/@team/**", "/")).toEqual([
      "/@team",
      "/@team.html",
      "/@team/*",
      "/%40team",
      "/%40team.html",
      "/%40team/*",
    ])
  })

  let app: FakeApp
  const output = async () => (await Bun.file(join(app.root, ".output/wrangler.json")).json()) as Record<string, unknown>

  async function rebuild(overrides?: HamurConfig): Promise<string[]> {
    const lines: string[] = []
    const warn = console.warn
    console.warn = (line: string) => void lines.push(line)
    try {
      await build(await createContext({ rootDir: app.root, overrides }))
    } finally {
      console.warn = warn
    }
    return lines
  }

  beforeAll(async () => {
    app = await createApp(
      {
        "package.json": JSON.stringify({ name: "shop", type: "module" }),
        "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
        "wrangler.json": JSON.stringify({
          compatibility_date: "2099-01-01",
          vars: { GREETING: "base" },
          env: { staging: { vars: { GREETING: "staging" }, name: "shop-staging" }, production: { vars: {} } },
        }),
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare" }));`,
    )
  })

  afterAll(() => app.cleanup())

  test("a newer compatibility_date survives, and env is copied through as written without cloudflare.env", async () => {
    expect(await rebuild()).toEqual([])
    const config = await output()
    expect(config.compatibility_date).toBe("2099-01-01")
    expect(config.vars).toEqual({ GREETING: "base" })
    expect(Object.keys(config.env as object)).toEqual(["staging", "production"])
  })

  test("cloudflare.observability writes observability.enabled, the app's own value wins, and off writes none", async () => {
    await app.write("wrangler.json", "{}")
    await rebuild()
    expect((await output()).observability).toBeUndefined()
    await rebuild({ cloudflare: { observability: true } })
    expect((await output()).observability).toEqual({ enabled: true })
    await app.write("wrangler.json", JSON.stringify({ observability: { enabled: false, head_sampling_rate: 0.1 } }))
    await rebuild({ cloudflare: { observability: true } })
    expect((await output()).observability).toEqual({ enabled: false, head_sampling_rate: 0.1 })
  })

  test("an older one is raised to the minimum with a warning; none given writes the minimum", async () => {
    await app.write("wrangler.json", JSON.stringify({ compatibility_date: "2020-01-01" }))
    expect(await rebuild()).toContain(
      "[hamur] " +
        diagnostic(
          "HAMUR_W2058",
          `compatibility_date 2020-01-01 is older than Hamur's minimum ${COMPATIBILITY_DATE}; using ${COMPATIBILITY_DATE}`,
        ),
    )
    expect((await output()).compatibility_date).toBe(COMPATIBILITY_DATE)
    await app.write("wrangler.json", "{}")
    expect(await rebuild()).toEqual([])
    expect((await output()).compatibility_date).toBe(COMPATIBILITY_DATE)
  })

  test("a value that is not a YYYY-MM-DD date fails the build", async () => {
    await app.write("wrangler.json", JSON.stringify({ compatibility_date: "next week" }))
    await expect(rebuild()).rejects.toThrow(
      `HAMUR_E2132 compatibility_date "next week" in wrangler.json is not a YYYY-MM-DD date`,
    )
  })

  test("cloudflare.env: the block's keys go over the top level and env is dropped; an unknown name lists the envs", async () => {
    const wrangler = {
      compatibility_date: "2099-01-01",
      vars: { GREETING: "base", KEPT: "yes" },
      env: {
        staging: { vars: { GREETING: "staging" }, name: "shop-staging", compatibility_date: "2098-01-01" },
        production: {},
      },
    }
    await app.write("wrangler.json", JSON.stringify(wrangler))
    await rebuild({ cloudflare: { env: "staging" } })
    const config = await output()
    expect(config.vars).toEqual({ GREETING: "staging" })
    expect(config.name).toBe("shop-staging")
    expect(config.compatibility_date).toBe("2098-01-01")
    expect(config.env).toBeUndefined()
    expect(config.main).toBe("server/index.mjs")

    await expect(rebuild({ cloudflare: { env: "qa" } })).rejects.toThrow(
      `cloudflare.env "qa" is not an env of the wrangler config (envs: production, staging)`,
    )
    await app.write("wrangler.json", "{}")
    await expect(rebuild({ cloudflare: { env: "qa" } })).rejects.toThrow(
      `cloudflare.env "qa" is not an env of the wrangler config (envs: none)`,
    )
  })

  test("cloudflare.env must be a non-empty string", async () => {
    await expect(rebuild({ cloudflare: { env: 3 as unknown as string } })).rejects.toThrow(
      "cloudflare.env must be a non-empty string (got 3)",
    )
  })

  test("cloudflare.bindings must be an object of { id } objects with a non-empty id", async () => {
    await expect(rebuild({ cloudflare: { bindings: [] as never } })).rejects.toThrow(
      "cloudflare.bindings must be an object of bindings (got an array)",
    )
    await expect(rebuild({ cloudflare: { bindings: { DB: "x" as never } } })).rejects.toThrow(
      'cloudflare.bindings.DB must be an object (got "x")',
    )
    await expect(rebuild({ cloudflare: { bindings: { DB: { id: "" } } } })).rejects.toThrow(
      'cloudflare.bindings.DB.id must be a non-empty string (got "")',
    )
  })

  test("the build writes .wrangler/deploy/config.json relative to that file", async () => {
    await rebuild()
    expect(await Bun.file(join(app.root, ".wrangler/deploy/config.json")).json()).toEqual({
      configPath: "../../.output/wrangler.json",
    })
  })

  test("a custom outputDir gets the relative path to its wrangler.json", async () => {
    await rebuild({ outputDir: "build/out" })
    expect(await Bun.file(join(app.root, ".wrangler/deploy/config.json")).json()).toEqual({
      configPath: "../../build/out/wrangler.json",
    })
  })
})

describe("run_worker_first and the assets binding", () => {
  test("a route rule pattern becomes Cloudflare patterns in which * matches /", () => {
    expect(workerFirstPatterns("/api/**", "/")).toEqual(["/api", "/api.html", "/api/*"])
    expect(workerFirstPatterns("/api/**:rest", "/")).toEqual(["/api", "/api.html", "/api/*"])
    expect(workerFirstPatterns("/", "/")).toEqual(["/", "/index.html"])
    expect(workerFirstPatterns("/**", "/")).toEqual(["/", "/*"])
    expect(workerFirstPatterns("/users/:id/edit", "/")).toEqual([
      "/users/*/edit",
      "/users/*/edit.html",
      "/users/*/edit/",
      "/users/*/edit/index.html",
    ])
    expect(workerFirstPatterns("/blog/*", "/")).toEqual(["/blog/*"])
    expect(workerFirstPatterns("/files/:name(\\d+)", "/")).toEqual(["/files/*"])
    expect(workerFirstPatterns("/docs/:section?", "/")).toEqual([
      "/docs",
      "/docs.html",
      "/docs/",
      "/docs/index.html",
      "/docs/*",
    ])
    expect(workerFirstPatterns("/api/**", "/app/")).toEqual(["/app/api", "/app/api.html", "/app/api/*"])
    expect(workerFirstPatterns("/**", "/app/")).toEqual(["/app", "/app.html", "/app/*"])
  })

  test("an exact path also lists its slash, .html and /index.html names, which every html_handling mode serves from the assets", () => {
    expect(workerFirstPatterns("/admin", "/")).toEqual(["/admin", "/admin.html", "/admin/", "/admin/index.html"])
  })

  test("a static segment is listed raw and percent-encoded when they differ", () => {
    expect(workerFirstPatterns("/über/**", "/")).toEqual([
      "/über",
      "/über.html",
      "/über/*",
      "/%C3%BCber",
      "/%C3%BCber.html",
      "/%C3%BCber/*",
    ])
  })

  let app: FakeApp
  const output = async () =>
    (await Bun.file(join(app.root, ".output/wrangler.json")).json()) as { assets: Record<string, unknown> }

  async function rebuild(overrides?: HamurConfig): Promise<string[]> {
    const lines: string[] = []
    const warn = console.warn
    console.warn = (line: string) => void lines.push(line)
    try {
      await build(await createContext({ rootDir: app.root, overrides }))
    } finally {
      console.warn = warn
    }
    return lines
  }

  beforeAll(async () => {
    app = await createApp(
      {
        "package.json": JSON.stringify({ name: "shop", type: "module" }),
        "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare" }));`,
    )
  })

  afterAll(() => app.cleanup())

  test("without a rule that needs the server the key is absent, and a miss is the worker's: not_found_handling is none", async () => {
    expect(await rebuild()).toEqual([])
    expect((await output()).assets).toEqual({
      html_handling: "drop-trailing-slash",
      not_found_handling: "none",
      directory: "public",
      binding: "ASSETS",
    })
  })

  test("cors, proxy, basicAuth and ipRestriction rules list their patterns; headers and redirect do not while _headers and _redirects carry them", async () => {
    await rebuild({
      routeRules: {
        "/api/**": { cors: true },
        "/upstream/**": { proxy: "https://example.com/**" },
        "/admin": { basicAuth: { username: "a", password: "a-literal-password" } },
        "/office/**": { ipRestriction: { allow: ["192.0.2.0/24"] } },
        "/fast/**": { headers: { "x-fast": "1" } },
        "/old": { redirect: "/new" },
      },
    })
    expect(((await output()).assets.run_worker_first as string[]).toSorted()).toEqual(
      [
        "/admin",
        "/admin.*",
        "/admin/",
        "/admin/_payload.json*",
        "/admin/_search/*/_payload.json*",
        "/admin/index*",
        "/api",
        "/api.html",
        "/api/*",
        "/office",
        "/office.*",
        "/office/*",
        "/upstream",
        "/upstream.html",
        "/upstream/*",
      ].toSorted(),
    )
  })

  test("no entry covers another, which wrangler refuses", async () => {
    await rebuild({ routeRules: { "/api/**": { cors: true }, "/api/open": { cors: true }, "/all/**": { cors: true } } })
    const first = (await output()).assets.run_worker_first as string[]
    expect(first.toSorted()).toEqual(["/all", "/all.html", "/all/*", "/api", "/api.html", "/api/*"])
  })

  test("a header set to false that _headers cannot remove sends the path to the worker; a security header it can detach does not", async () => {
    await rebuild({
      routeRules: {
        "/nocache/**": { headers: { "x-powered-by": false } },
        "/framed/**": { headers: { "x-frame-options": false } },
      },
    })
    expect((await output()).assets.run_worker_first).toEqual(["/nocache", "/nocache.html", "/nocache/*"])
  })

  test("cloudflare.runWorkerFirst is added as written after the computed patterns, duplicates once", async () => {
    await rebuild({
      routeRules: { "/api/**": { cors: true } },
      cloudflare: { runWorkerFirst: ["/files/*", "!/files/public/*", "/api/*"] },
    })
    expect(((await output()).assets.run_worker_first as string[]).toSorted()).toEqual([
      "!/files/public/*",
      "/api",
      "/api.html",
      "/api/*",
      "/files/*",
    ])
  })

  test("the app's own run_worker_first array is kept with the computed one, and true from either source wins", async () => {
    await app.write("wrangler.json", JSON.stringify({ assets: { run_worker_first: ["/mine/*"] } }))
    await rebuild({ routeRules: { "/api/**": { cors: true } } })
    expect(((await output()).assets.run_worker_first as string[]).toSorted()).toEqual([
      "/api",
      "/api.html",
      "/api/*",
      "/mine/*",
    ])
    await rebuild({ cloudflare: { runWorkerFirst: true } })
    expect((await output()).assets.run_worker_first).toBe(true)
    await app.write("wrangler.json", JSON.stringify({ assets: { run_worker_first: true } }))
    await rebuild()
    expect((await output()).assets.run_worker_first).toBe(true)
    await rm(join(app.root, "wrangler.json"))
  })

  test("past Cloudflare's 100 entries the build uses true and warns", async () => {
    const routeRules = Object.fromEntries(Array.from({ length: 51 }, (_, n) => [`/s${n}/**`, { cors: true }]))
    expect(await rebuild({ routeRules })).toContain(
      "[hamur] " +
        diagnostic(
          "HAMUR_W2061",
          "run_worker_first needs 153 patterns, past Cloudflare's 100; using true: every request runs the worker",
        ),
    )
    expect((await output()).assets.run_worker_first).toBe(true)
    const exact = Object.fromEntries(Array.from({ length: 25 }, (_, n) => [`/e${n}`, { cors: true }]))
    expect(await rebuild({ routeRules: exact })).toEqual([])
    expect(((await output()).assets.run_worker_first as string[]).length).toBe(100)
  })

  test("more than 100 header rules of _headers send them to the worker", async () => {
    const routeRules = Object.fromEntries(
      Array.from({ length: 101 }, (_, n) => [`/h${n}`, { headers: { "x-n": String(n) } }]),
    )
    const lines = await rebuild({ routeRules })
    expect(
      lines.some((line) =>
        /^\[hamur\] HAMUR_W2070 _headers has \d+ rules; Cloudflare reads the first 100 and ignores the rest; see \S+\/errors\/HAMUR_W2070$/.test(
          line,
        ),
      ),
    ).toBe(true)
    expect((await output()).assets.run_worker_first).toBe(true)
  })

  test("a ! pattern over a basicAuth or ipRestriction rule fails the build naming both patterns; basicAuth: false on that path lifts it", async () => {
    const guarded = {
      routeRules: { "/admin/**": { basicAuth: { username: "a", password: "a-literal-password" } } },
    }
    await expect(rebuild({ ...guarded, cloudflare: { runWorkerFirst: ["!/admin/static/*"] } })).rejects.toThrow(
      'HAMUR_E2139 cloudflare.runWorkerFirst pattern "!/admin/static/*" excludes paths that route rule "/admin/**" protects with basicAuth, which Cloudflare would then serve without the worker; narrow the pattern, or set basicAuth: false on that path',
    )
    await app.write("wrangler.json", JSON.stringify({ assets: { run_worker_first: ["!/admin/*"] } }))
    await expect(rebuild(guarded)).rejects.toThrow(
      'assets.run_worker_first pattern "!/admin/*" excludes paths that route rule "/admin/**" protects with basicAuth',
    )
    await rm(join(app.root, "wrangler.json"))
    const lifted = {
      ...guarded,
      routeRules: { ...guarded.routeRules, "/admin/static/**": { basicAuth: false as const } },
    }
    await rebuild({ ...lifted, cloudflare: { runWorkerFirst: ["!/admin/static/*"] } })
    expect((await output()).assets.run_worker_first as string[]).toContain("!/admin/static/*")
  })

  test("a ! pattern beside a guarded page builds, and one over a file of the page fails", async () => {
    const guarded = { routeRules: { "/admin": { basicAuth: { username: "a", password: "a-literal-password" } } } }
    const patterns = ["!/admin.css", "!/*.css", "!/admin/index.js"]
    await rebuild({ ...guarded, cloudflare: { runWorkerFirst: patterns } })
    expect((await output()).assets.run_worker_first).toEqual(expect.arrayContaining(patterns))
    for (const pattern of [
      "!/admin.html",
      "!/admin/_payload.json",
      "!/admin/_search/lang~3Den/_payload.json",
      "!/admin/index",
      "!/*.html",
    ])
      await expect(rebuild({ ...guarded, cloudflare: { runWorkerFirst: [pattern] } })).rejects.toThrow(
        `cloudflare.runWorkerFirst pattern "${pattern}" excludes paths that route rule "/admin" protects with basicAuth`,
      )
  })

  test("no entry is longer than the 100 characters Cloudflare allows", async () => {
    const path = `/${"a".repeat(88)}`
    await rebuild({ routeRules: { [path]: { basicAuth: { username: "a", password: "a-literal-password" } } } })
    const first = (await output()).assets.run_worker_first as string[]
    expect(first.filter((entry) => entry.length > 100)).toEqual([])
    expect(first.some((entry) => globsIntersect(entry, `${path}/_payload.json`))).toBe(true)
  })

  test("a ! pattern over a cors rule warns and a disjoint one is quiet", async () => {
    const routeRules = { "/api/**": { cors: true } }
    expect(await rebuild({ routeRules, cloudflare: { runWorkerFirst: ["!/other/*"] } })).toEqual([])
    expect(await rebuild({ routeRules, cloudflare: { runWorkerFirst: ["!/api/open/*"] } })).toContain(
      "[hamur] " +
        diagnostic(
          "HAMUR_W2061",
          'cloudflare.runWorkerFirst pattern "!/api/open/*" excludes paths that route rule "/api/**" needs the worker for (cors); Cloudflare serves them from the assets without it',
        ),
    )
  })

  test("an app's not_found_handling is replaced by none with a warning; none stays quiet", async () => {
    await app.write(
      "wrangler.json",
      JSON.stringify({ assets: { not_found_handling: "single-page-application", html_handling: "none" } }),
    )
    expect(await rebuild()).toContain(
      "[hamur] " +
        diagnostic(
          "HAMUR_W2060",
          `assets.not_found_handling "single-page-application" is replaced by "none": Hamur answers a miss itself`,
        ),
    )
    expect((await output()).assets).toEqual({
      html_handling: "none",
      not_found_handling: "none",
      directory: "public",
      binding: "ASSETS",
    })
    await app.write("wrangler.json", JSON.stringify({ assets: { not_found_handling: "none" } }))
    expect(await rebuild()).toEqual([])
    await rm(join(app.root, "wrangler.json"))
  })

  test("with app.baseURL the public files are below it, and the home page keeps its slash unless a redirect decides it", async () => {
    const at = (name: string) => Bun.file(join(app.root, ".output/public", name))
    const overrides: HamurConfig = { app: { baseURL: "/app/" }, prerender: { routes: ["/"] } }
    await app.write("public/below.txt", "below")
    await app.write("public/_redirects", "/app/old /app/new 301\n")
    await app.write("wrangler.json", JSON.stringify({ assets: { base_path: "/app/" } }))
    expect(await rebuild(overrides)).toContain(
      "[hamur] " +
        diagnostic(
          "HAMUR_W2060",
          'assets.base_path "/app/" is left out: the public files are already below app.baseURL "/app/"',
        ),
    )
    expect((await output()).assets).not.toHaveProperty("base_path")
    expect(await at("app/below.txt").text()).toBe("below")
    expect(await at("below.txt").exists()).toBe(false)
    expect(await at("app/_redirects").exists()).toBe(false)
    expect(await at("_redirects").text()).toBe("/app/old /app/new 301\n/app/ /app 200\n")
    await app.write("public/_redirects", "/app/* /moved 301\n")
    await rebuild(overrides)
    expect(await at("_redirects").text()).toBe("/app/* /moved 301\n")
    for (const name of ["wrangler.json", "public/_redirects", "public/below.txt"]) await rm(join(app.root, name))
  })

  test("with a non-empty run_worker_first the entry asks env.ASSETS for a public file; without it, it does not", async () => {
    await rebuild({ routeRules: { "/api/**": { cors: true } } })
    const asked: string[] = []
    const assets = {
      fetch: async (request: Request) => (
        asked.push(new URL(request.url).pathname),
        new Response("body", { headers: { "content-type": "text/plain" } })
      ),
    }
    const first = (await import(`${join(app.root, ".output/server/index.mjs")}?first`)).default
    const answer = await first.fetch(
      new Request("https://x.example/api/data.txt", { headers: { origin: "https://a.example" } }),
      { ASSETS: assets },
    )
    expect([answer.status, await answer.text(), answer.headers.get("access-control-allow-origin"), asked]).toEqual([
      200,
      "body",
      "*",
      ["/api/data.txt"],
    ])
    const posted = await first.fetch(new Request("https://x.example/api/data.txt", { method: "POST" }), {
      ASSETS: assets,
    })
    expect(asked).toEqual(["/api/data.txt"])
    await posted.body?.cancel()
    await rebuild({ routeRules: {} })
    const plain = (await import(`${join(app.root, ".output/server/index.mjs")}?plain`)).default
    const miss = await plain.fetch(new Request("https://x.example/data.txt"), { ASSETS: assets })
    expect([miss.status, asked]).toEqual([404, ["/api/data.txt"]])
  })
})

describe("cloudflare-r2 and cloudflare-cache mounts in the worker", () => {
  const RUNNER = `import { registerHooks } from "node:module";
registerHooks({ resolve: (specifier, context, next) => (specifier === "cloudflare:workers" ? { url: "data:text/javascript,export const env = globalThis.__env;", shortCircuit: true } : next(specifier, context)) });
const objects = new Map();
const cached = new Map();
const bucket = {
  get: async (key) => (objects.has(key) ? { arrayBuffer: async () => objects.get(key).slice().buffer } : null),
  put: async (key, value) => void objects.set(key, value.slice()),
  delete: async (keys) => void [keys].flat().forEach((key) => objects.delete(key)),
  list: async ({ prefix = "" } = {}) => ({ objects: [...objects.keys()].filter((key) => key.startsWith(prefix)).map((key) => ({ key })), truncated: false }),
};
const cache = {
  match: async (url) => (cached.has(url) ? new Response(cached.get(url).slice()) : undefined),
  put: async (url, response) => void cached.set(url, new Uint8Array(await response.arrayBuffer())),
  delete: async (url) => cached.delete(url),
};
globalThis.__env = { FILES: bucket };
globalThis.caches = { default: cache, open: async () => cache };
const worker = (await import("./.output/server/index.mjs")).default;
const get = async (path) => (await worker.fetch(new Request("http://x" + path), {}, { waitUntil() {} })).json();
process.stdout.write(JSON.stringify({ bun: typeof Bun !== "undefined", mounts: await get("/api/mounts"), list: await get("/api/list"), objects: [...objects.keys()], cached: [...cached.keys()] }));
`

  test("a route writes and reads both mounts through the bindings, and listing the cache mount fails with its message", async () => {
    const app = await createApp(
      {
        "app/pages/index.ts": `export default () => "home";`,
        "/api/mounts": `import { useStorage } from "hamur/server";
export default async () => {
  const files = useStorage("files");
  const memo = useStorage("memo");
  await files.setItem("user:1", { name: "ada" });
  await memo.setItem("page:home", "<h1>cached</h1>", { ttl: 60 });
  return { file: await files.getItem("user:1"), keys: await files.getKeys(), memo: await memo.getItem("page:home"), none: (await memo.getItem("page:other")) ?? null };
};`,
        "/api/list": `import { useStorage } from "hamur/server";
export default async () => {
  try {
    await useStorage("memo").getKeys();
  } catch (error) {
    return { error: error.message };
  }
};`,
      },
      `import { cloudflareCache, cloudflareR2 } from "hamur/storage";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare", storage: { files: cloudflareR2({ binding: "FILES", base: "app/" }), memo: cloudflareCache() } }));`,
    )
    try {
      await build(await createContext({ rootDir: app.root }))
      await app.write("run.mjs", RUNNER)
      const child = Bun.spawn(["node", join(app.root, "run.mjs")], { cwd: app.root, stdout: "pipe", stderr: "pipe" })
      const [out, err, code] = await Promise.all([
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
        child.exited,
      ])
      expect({ code, err }).toEqual({ code: 0, err: "" })
      expect(JSON.parse(out)).toEqual({
        bun: false,
        mounts: { file: { name: "ada" }, keys: ["user:1"], memo: "<h1>cached</h1>", none: null },
        list: { error: "cloudflare-cache cannot list keys" },
        objects: ["app/user:1"],
        cached: ["https://hamur.cache/page%3Ahome"],
      })
    } finally {
      await app.cleanup()
    }
  }, 60_000)

  test("a preset other than cloudflare refuses the mounts at build", async () => {
    const other = await createApp(
      { "app/pages/index.ts": `export default () => "home";` },
      `import { cloudflareR2 } from "hamur/storage";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "node", storage: { files: cloudflareR2({ binding: "FILES" }) } }));`,
    )
    try {
      await expect(build(await createContext({ rootDir: other.root }))).rejects.toThrow(
        'Storage mount "files" uses the "cloudflare-r2" driver, which the "node" preset cannot run (it runs on: cloudflare, cloudflare-pages)',
      )
    } finally {
      await other.cleanup()
    }
  })
})

describe("tasks.queue on the cloudflare preset", () => {
  let app: FakeApp
  const QUEUED = {
    "app/pages/index.ts": `export default () => "home";`,
    "server/tasks/echo.ts": `import { defineTask } from "hamur/server";\nexport default defineTask({ run: (payload) => payload });`,
    "/api/queue": `import { enqueue } from "hamur/server";\nexport default async () => (await enqueue("echo", { a: 1 }, { delay: 5 }), "queued");`,
  }

  beforeAll(async () => {
    app = await createApp(
      QUEUED,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare", tasks: { queue: { name: "jobs" } } }));`,
    )
    await build(await createContext({ rootDir: app.root }))
  })

  afterAll(() => app.cleanup())

  test("the build adds the producer and the consumer to wrangler.json, and the worker sends { task, payload } to env.TASKS_QUEUE", async () => {
    expect((await Bun.file(join(app.root, ".output/wrangler.json")).json()).queues).toEqual({
      producers: [{ binding: "TASKS_QUEUE", queue: "jobs" }],
      consumers: [{ queue: "jobs" }],
    })
    const sent: unknown[][] = []
    const worker = (await import(join(app.root, ".output/server/index.mjs"))).default
    const env = { TASKS_QUEUE: { send: async (...args: unknown[]) => void sent.push(args) } }
    const response = await worker.fetch(new Request("http://x/api/queue"), env, { waitUntil: () => {} })
    expect(await response.text()).toBe("queued")
    expect(sent).toEqual([
      [
        { task: "echo", payload: '{"a":1}' },
        { contentType: "json", delaySeconds: 5 },
      ],
    ])
  })

  test("a producer the app's wrangler config declares for that binding is kept as written, and the consumer goes after the app's own", async () => {
    await app.write(
      "wrangler.json",
      JSON.stringify({
        queues: {
          producers: [{ binding: "TASKS_QUEUE", queue: "jobs", delivery_delay: 2 }],
          consumers: [{ queue: "other" }],
        },
      }),
    )
    await build(await createContext({ rootDir: app.root }))
    expect((await Bun.file(join(app.root, ".output/wrangler.json")).json()).queues).toEqual({
      producers: [{ binding: "TASKS_QUEUE", queue: "jobs", delivery_delay: 2 }],
      consumers: [{ queue: "other" }, { queue: "jobs" }],
    })
    await app.write("wrangler.json", JSON.stringify({ queues: { consumers: [{ queue: "jobs", max_batch_size: 5 }] } }))
    await build(await createContext({ rootDir: app.root }))
    expect((await Bun.file(join(app.root, ".output/wrangler.json")).json()).queues.consumers).toEqual([
      { queue: "jobs", max_batch_size: 5 },
    ])
  })

  test("a producer for that binding sending to another queue than tasks.queue.name fails the build", async () => {
    await app.write(
      "wrangler.json",
      JSON.stringify({
        queues: {
          producers: [{ binding: "TASKS_QUEUE", queue: "jobs-staging" }],
          consumers: [{ queue: "jobs-staging" }],
        },
      }),
    )
    await expect(build(await createContext({ rootDir: app.root }))).rejects.toThrow(
      `HAMUR_E2133 tasks.queue.name is "jobs", but the app's wrangler config sends the TASKS_QUEUE producer to queue "jobs-staging"; set tasks.queue.name to the same queue, or remove that producer`,
    )
    await app.write("wrangler.json", "{}")
  })

  test("a binding of another type with the queue's binding name fails the build", async () => {
    await app.write("wrangler.json", JSON.stringify({ kv_namespaces: [{ binding: "TASKS_QUEUE", id: "1" }] }))
    await expect(build(await createContext({ rootDir: app.root }))).rejects.toThrow(
      `HAMUR_E2134 tasks.queue.binding "TASKS_QUEUE" is already the kv_namespaces binding of the app's wrangler config; set tasks.queue.binding to another name`,
    )
    await app.write(
      "wrangler.json",
      JSON.stringify({ durable_objects: { bindings: [{ name: "TASKS_QUEUE", class_name: "Room" }] } }),
    )
    await expect(build(await createContext({ rootDir: app.root }))).rejects.toThrow(
      '"TASKS_QUEUE" is already the durable_objects binding',
    )
    await app.write("wrangler.json", JSON.stringify({ vars: { TASKS_QUEUE: "x" } }))
    await expect(build(await createContext({ rootDir: app.root }))).rejects.toThrow(
      '"TASKS_QUEUE" is already the vars binding',
    )
    await app.write("wrangler.json", "{}")
  })

  test("another preset warns that tasks.queue is not used there", async () => {
    const other = await createApp(
      QUEUED,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "node", tasks: { queue: { name: "jobs" } } }));`,
    )
    const warn = spyOn(console, "warn").mockImplementation(() => {})
    try {
      await build(await createContext({ rootDir: other.root }))
      expect(warn.mock.calls.map(([line]) => line)).toContain(
        "[hamur] " + diagnostic("HAMUR_W2076", "tasks.queue is used on the cloudflare and vercel presets only"),
      )
    } finally {
      warn.mockRestore()
      await other.cleanup()
    }
  })
})

describe("the Workers scheduled, queue, email and tail handlers", () => {
  type Ctx = { waitUntil(promise: Promise<unknown>): void }
  type Message = { id: string; timestamp: Date; body: unknown; attempts: number; ack(): void; retry(): void }
  type Worker = {
    scheduled(
      controller: { cron: string; scheduledTime?: number; noRetry?(): void },
      env: unknown,
      ctx: Ctx,
    ): Promise<void>
    queue(
      batch: { queue: string; messages: Message[]; ackAll(): void; retryAll(): void },
      env: unknown,
      ctx: Ctx,
    ): Promise<void>
    email(message: { from: string; to: string; setReject(reason: string): void }, env: unknown, ctx: Ctx): Promise<void>
    tail(events: unknown[], env: unknown, ctx: Ctx): Promise<void>
  }
  type Seen = { secret?: string; runs: unknown[][]; hooks: unknown[][]; errors: unknown[][]; tailDone?: boolean }
  const seen = () => (globalThis as unknown as { __cf668: Seen }).__cf668
  const task = (
    name: string,
    body = `globalThis.__cf668.runs.push([${JSON.stringify(name)}, ctx.cron ?? null, ctx.scheduledTime ?? null])`,
  ) => `import { defineTask } from "hamur/server";\nexport default defineTask({ run: (payload, ctx) => { ${body}; } });`
  const context = () => {
    const waited: Promise<unknown>[] = []
    return {
      ctx: { waitUntil: (promise: Promise<unknown>) => void waited.push(promise) },
      settled: () => Promise.allSettled(waited),
      waited,
    }
  }
  const message = (id: string, body: unknown) => {
    const calls: string[] = []
    const value: Message = {
      id,
      timestamp: new Date(0),
      body,
      attempts: 1,
      ack: () => void calls.push("ack"),
      retry: () => void calls.push("retry"),
    }
    return { value, calls }
  }
  const batch = (queue: string, messages: Message[]) => ({ queue, messages, ackAll: () => {}, retryAll: () => {} })
  const hold = () => {
    let release!: () => void
    ;(seen() as Seen & { gate?: Promise<void> }).gate = new Promise<void>((resolve) => (release = resolve))
    return () => {
      release()
      ;(seen() as Seen & { gate?: Promise<void> }).gate = undefined
    }
  }
  const states = (promises: Promise<unknown>[]) =>
    Promise.all(
      promises.map((promise) =>
        Promise.race([
          promise.then(
            () => "settled",
            () => "settled",
          ),
          new Promise((resolve) => setTimeout(() => resolve("pending"), 10)),
        ]),
      ),
    )

  let app: FakeApp
  let worker: Worker

  beforeAll(async () => {
    app = await createApp(
      {
        "app/pages/index.ts": `export default () => "home";`,
        "server/tasks/report.ts": task("report"),
        "server/tasks/cleanup.ts": task("cleanup"),
        "server/tasks/weekly.ts": task("weekly"),
        "server/tasks/echo.ts": task(
          "echo",
          `globalThis.__cf668.runs.push(["echo", payload.at instanceof Date, payload.n])`,
        ),
        "server/tasks/fail.ts": task("fail", `throw new Error("fail ran")`),
        "app/env.ts": `import { defineEnv } from "hamur";\nexport default defineEnv({ API_SECRET: { default: "base" } });\n`,
        "plugin events": `export default (server) => {
  const seen = (globalThis.__cf668 = { secret: server.runtimeConfig.apiSecret, runs: [], hooks: [], errors: [] });
  server.hooks.hook("task:error", (error, info) => { seen.errors.push([info.name, info.trigger, error.message]); });
  server.hooks.hook("cloudflare:scheduled", async ({ controller, env, context }) => {
    await seen.gate;
    seen.hooks.push(["scheduled", controller.cron, env.HAMUR_API_SECRET, typeof context.waitUntil]);
  });
  server.hooks.hook("cloudflare:queue", async ({ batch }) => {
    await seen.gate;
    if (batch.queue === "broken") throw new Error("queue listener failed");
    seen.hooks.push(["queue", batch.queue, batch.messages.map((m) => m.id)]);
    if (batch.queue === "app") for (const m of batch.messages) m.ack();
  });
  server.hooks.hook("cloudflare:email", async ({ message }) => {
    await new Promise((resolve) => setTimeout(resolve, 20));
    if (message.to === "bounce@example.com") throw new Error("forward refused");
    if (message.from === "spam@example.com") message.setReject("spam");
    seen.hooks.push(["email", message.from]);
  });
  server.hooks.hook("cloudflare:tail", async ({ events }) => {
    await new Promise((resolve) => setTimeout(resolve, 20));
    seen.hooks.push(["tail", events.length]);
    seen.tailDone = true;
  });
};`,
      },
      `import { env } from "hamur";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({
  framework: "fake",
  preset: "cloudflare",
  runtimeConfig: { apiSecret: env("API_SECRET"), public: {} },
  scheduledTasks: { "*/5 * * * *": "report", "@hourly": "cleanup", "0 9 * * 1": "weekly" },
  tasks: { queue: { name: "jobs" } },
}));`,
    )
    await build(await createContext({ rootDir: app.root }))
    worker = (await import(join(app.root, ".output/server/index.mjs"))).default
  }, 60_000)

  afterAll(() => app.cleanup())

  test("wrangler.json gets each expression's Cloudflare form in triggers.crons (0 9 * * 1 is 0 9 * * MON) and the task queue as a consumer", async () => {
    const config = await Bun.file(join(app.root, ".output/wrangler.json")).json()
    expect(config.triggers).toEqual({ crons: ["*/5 * * * *", "0 * * * *", "0 9 * * MON"] })
    expect(config.queues.consumers).toEqual([{ queue: "jobs" }])
  })

  test("scheduled starts the plugins with the runtime config resolved from its env, runs the matching task once and no other, then calls cloudflare:scheduled with its env through ctx.waitUntil", async () => {
    const { ctx, settled, waited } = context()
    await worker.scheduled(
      { cron: "*/5 * * * *", scheduledTime: 1_700_000_100_000, noRetry() {} },
      { API_SECRET: "from-cron", HAMUR_API_SECRET: "from-cron" },
      ctx,
    )
    expect(seen().secret).toBe("from-cron")
    expect(seen().runs).toEqual([["report", "*/5 * * * *", 1_700_000_100_000]])
    await settled()
    expect(seen().hooks).toEqual([["scheduled", "*/5 * * * *", "from-cron", "function"]])
    seen().hooks.length = 0
    const release = hold()
    const later = context()
    await worker.scheduled({ cron: "*/5 * * * *", scheduledTime: 0 }, {}, later.ctx)
    expect(seen().hooks).toEqual([])
    expect(await states(later.waited)).toEqual(["pending"])
    release()
    await later.settled()
    expect(await states(later.waited)).toEqual(["settled"])
    expect(seen().hooks).toEqual([["scheduled", "*/5 * * * *", undefined, "function"]])
    expect(waited.length).toBe(1)
  })

  test("scheduled matches 0 9 * * 1 by its Cloudflare form 0 9 * * MON; the numeric form runs nothing", async () => {
    seen().runs.length = 0
    const { ctx, settled } = context()
    await worker.scheduled({ cron: "0 9 * * MON", scheduledTime: 0 }, {}, ctx)
    await worker.scheduled({ cron: "0 9 * * 1", scheduledTime: 0 }, {}, ctx)
    await settled()
    expect(seen().runs).toEqual([["weekly", "0 9 * * 1", 0]])
  })

  test("a task batch runs each message's task with the payload parsed, acks what resolved, retries what threw or is no task message, then calls cloudflare:queue", async () => {
    seen().runs.length = 0
    seen().hooks.length = 0
    const ok = message("m1", { task: "echo", payload: stringify({ at: new Date(0), n: 1 }, "payload") })
    const failing = message("m2", { task: "fail", payload: stringify(undefined, "payload") })
    const shapeless = message("m3", { hello: "world" })
    const { ctx, settled } = context()
    const error = spyOn(console, "error").mockImplementation(() => {})
    try {
      await worker.queue(batch("jobs", [ok.value, failing.value, shapeless.value]), {}, ctx)
      await settled()
    } finally {
      error.mockRestore()
    }
    expect([ok.calls, failing.calls, shapeless.calls]).toEqual([["ack"], ["retry"], ["retry"]])
    expect(seen().runs).toEqual([["echo", true, 1]])
    expect(seen().errors).toContainEqual(["fail", "queue", "fail ran"])
    expect(seen().hooks).toEqual([["queue", "jobs", ["m1", "m2", "m3"]]])
  })

  test("queue(fakeBatch, env, ctx) of another queue runs no task and reaches the plugin's cloudflare:queue hook", async () => {
    seen().runs.length = 0
    seen().hooks.length = 0
    const own = message("a1", { task: "echo", payload: "{}" })
    const { ctx, settled, waited } = context()
    const release = hold()
    await worker.queue(batch("app", [own.value]), {}, ctx)
    expect(own.calls).toEqual([])
    expect(await states(waited)).toEqual(["pending"])
    release()
    await settled()
    expect(seen().runs).toEqual([])
    expect(seen().hooks).toEqual([["queue", "app", ["a1"]]])
    expect(own.calls).toEqual(["ack"])
  })

  test("a cloudflare:queue listener that rejects hands its rejection to ctx.waitUntil, so Cloudflare fails the batch", async () => {
    const { ctx, waited } = context()
    await worker.queue(batch("broken", [message("b1", {}).value]), {}, ctx)
    expect(await Promise.allSettled(waited)).toEqual([
      { status: "rejected", reason: new Error("queue listener failed") },
    ])
  })

  test("email awaits its listeners in the handler: a setReject they make is done when it resolves", async () => {
    seen().hooks.length = 0
    const rejected: string[] = []
    const { ctx } = context()
    await worker.email(
      { from: "a@example.com", to: "b@example.com", setReject: (reason) => void rejected.push(reason) },
      {},
      ctx,
    )
    expect(seen().hooks).toEqual([["email", "a@example.com"]])
    await worker.email(
      { from: "spam@example.com", to: "b@example.com", setReject: (reason) => void rejected.push(reason) },
      {},
      ctx,
    )
    expect(rejected).toEqual(["spam"])
  })

  test("email throws when a listener throws, so the mail is not accepted and lost", async () => {
    const { ctx } = context()
    await expect(
      worker.email({ from: "a@example.com", to: "bounce@example.com", setReject: () => {} }, {}, ctx),
    ).rejects.toThrow("forward refused")
  })

  test("tail reaches its hook, and the hook's promise is what ctx.waitUntil holds", async () => {
    seen().hooks.length = 0
    const { ctx, settled } = context()
    await worker.tail([{}, {}], {}, ctx)
    expect(seen().tailDone).toBeUndefined()
    await settled()
    expect(seen().tailDone).toBe(true)
    expect(seen().hooks).toEqual([["tail", 2]])
  })

  test("with no listener, a batch of another queue throws and a mail is rejected with No email handler; no scheduledTasks or tasks.queue writes no triggers or queues", async () => {
    const bare = await createApp(
      { "app/pages/index.ts": `export default () => "home";` },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare" }));`,
    )
    try {
      await build(await createContext({ rootDir: bare.root }))
      const plain = (await import(join(bare.root, ".output/server/index.mjs"))).default as Worker
      const { ctx } = context()
      const own = message("a1", {})
      await expect(plain.queue(batch("app", [own.value]), {}, ctx)).rejects.toThrow(
        'HAMUR_E2157 queue "app" has no cloudflare:queue hook',
      )
      expect(own.calls).toEqual([])
      const rejected: string[] = []
      await plain.email(
        { from: "a@example.com", to: "b@example.com", setReject: (reason) => void rejected.push(reason) },
        {},
        ctx,
      )
      expect(rejected).toEqual(["No email handler"])
      const config = await Bun.file(join(bare.root, ".output/wrangler.json")).json()
      expect(config.triggers).toBeUndefined()
      expect(config.queues).toBeUndefined()
    } finally {
      await bare.cleanup()
    }
  }, 60_000)
})

describe("storage mounts on cloudflare-kv and cloudflare-r2 write kv_namespaces and r2_buckets", () => {
  let app: FakeApp
  const STORAGE = `{ cache: cloudflareKV({ binding: "CACHE" }), files: cloudflareR2({ binding: "FILES" }) }`
  const wrangler = async () =>
    (await Bun.file(join(app.root, ".output/wrangler.json")).json()) as Record<string, unknown>

  async function rebuild(overrides?: HamurConfig): Promise<string[]> {
    const warn = spyOn(console, "warn").mockImplementation(() => {})
    try {
      await build(await createContext({ rootDir: app.root, overrides }))
      return warn.mock.calls.map(([line]) => String(line))
    } finally {
      warn.mockRestore()
    }
  }

  beforeAll(async () => {
    app = await createApp(
      { "app/pages/index.ts": `export default () => "home";` },
      `import { cloudflareKV, cloudflareR2 } from "hamur/storage";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare", storage: ${STORAGE} }));`,
    )
  })

  afterAll(async () => {
    delete process.env.HAMUR_CF_CACHE_ID
    delete process.env.HAMUR_CF_FILES_ID
    await app.cleanup()
  })

  test("an id from the environment or from cloudflare.bindings writes the entry; the bucket name is the R2 id", async () => {
    process.env.HAMUR_CF_CACHE_ID = "kv-1"

    process.env.HAMUR_CF_FILES_ID = "uploads"
    expect((await rebuild()).filter((line) => line.includes("has no id"))).toEqual([])
    const config = await wrangler()
    expect(config.kv_namespaces).toEqual([{ binding: "CACHE", id: "kv-1" }])
    expect(config.r2_buckets).toEqual([{ binding: "FILES", bucket_name: "uploads" }])
    delete process.env.HAMUR_CF_CACHE_ID
    delete process.env.HAMUR_CF_FILES_ID
    await rebuild({ cloudflare: { bindings: { CACHE: { id: "kv-2" }, FILES: { id: "bucket-2" } } } })
    const named = await wrangler()
    expect(named.kv_namespaces).toEqual([{ binding: "CACHE", id: "kv-2" }])
    expect(named.r2_buckets).toEqual([{ binding: "FILES", bucket_name: "bucket-2" }])
  })

  test("mounts another copy of hamur/storage made are still built in: their bindings are written", async () => {
    const elsewhere = (name: string) => `/elsewhere/node_modules/hamur/src/server/storage/drivers/${name}.ts`
    await rebuild({
      cloudflare: { bindings: { CACHE: { id: "kv-3" }, FILES: { id: "bucket-3" } } },
      storage: {
        cache: { ...cloudflareKV({ binding: "CACHE" }), driver: elsewhere("cloudflare-kv") },
        files: { ...cloudflareR2({ binding: "FILES" }), driver: elsewhere("cloudflare-r2") },
      },
    })
    const config = await wrangler()
    expect(config.kv_namespaces).toEqual([{ binding: "CACHE", id: "kv-3" }])
    expect(config.r2_buckets).toEqual([{ binding: "FILES", bucket_name: "bucket-3" }])
  })

  test("cloudflare.bindings wins over the environment, and the entry goes after the app's own", async () => {
    process.env.HAMUR_CF_CACHE_ID = "from-env"
    await app.write("wrangler.json", JSON.stringify({ kv_namespaces: [{ binding: "OTHER", id: "o" }] }))
    await rebuild({ cloudflare: { bindings: { CACHE: { id: "from-config" } } } })
    expect((await wrangler()).kv_namespaces).toEqual([
      { binding: "OTHER", id: "o" },
      { binding: "CACHE", id: "from-config" },
    ])
    delete process.env.HAMUR_CF_CACHE_ID
    await app.write("wrangler.json", "{}")
  })

  test("the environment variable is the upper-cased binding with each other character turned into _, and the warning names it", async () => {
    const storage = { cache: cloudflareKV({ binding: "my-kv" }) }
    const lines = await rebuild({ storage })
    expect(lines.filter((line) => line.includes("my-kv"))).toEqual([
      "[hamur] " +
        diagnostic(
          "HAMUR_W2059",
          `storage mount "cache" uses the cloudflare-kv binding "my-kv", which has no id and is not in the app's wrangler config; set cloudflare.bindings.my-kv.id or env HAMUR_CF_MY_KV_ID, or add a kv_namespaces entry with binding "my-kv"`,
        ),
    ])
    process.env.HAMUR_CF_MY_KV_ID = "dashed"
    await rebuild({ storage })
    delete process.env.HAMUR_CF_MY_KV_ID
    expect((await wrangler()).kv_namespaces).toEqual([{ binding: "my-kv", id: "dashed" }])
  })

  test("the app's own entry wins and gets no warning", async () => {
    await app.write(
      "wrangler.json",
      JSON.stringify({
        kv_namespaces: [{ binding: "CACHE", id: "mine", preview_id: "p" }],
        r2_buckets: [{ binding: "FILES", bucket_name: "mine" }],
      }),
    )
    const lines = await rebuild({ cloudflare: { bindings: { CACHE: { id: "ignored" }, FILES: { id: "ignored" } } } })
    const config = await wrangler()
    expect(config.kv_namespaces).toEqual([{ binding: "CACHE", id: "mine", preview_id: "p" }])
    expect(config.r2_buckets).toEqual([{ binding: "FILES", bucket_name: "mine" }])
    expect(lines.filter((line) => line.includes("has no id"))).toEqual([])
    await app.write("wrangler.json", "{}")
  })

  test("a binding with no id and no entry warns once and writes nothing", async () => {
    const lines = await rebuild({
      storage: {
        b: cloudflareKV({ binding: "CACHE" }),
        files: cloudflareR2({ binding: "FILES" }),
      },
    })
    expect(lines.filter((line) => line.includes("has no id"))).toEqual([
      "[hamur] " +
        diagnostic(
          "HAMUR_W2059",
          `storage mount "cache" uses the cloudflare-kv binding "CACHE", which has no id and is not in the app's wrangler config; set cloudflare.bindings.CACHE.id or env HAMUR_CF_CACHE_ID, or add a kv_namespaces entry with binding "CACHE"`,
        ),
      "[hamur] " +
        diagnostic(
          "HAMUR_W2059",
          `storage mount "files" uses the cloudflare-r2 binding "FILES", which has no id and is not in the app's wrangler config; set cloudflare.bindings.FILES.id or env HAMUR_CF_FILES_ID, or add a r2_buckets entry with binding "FILES"`,
        ),
    ])
    const config = await wrangler()
    expect(config.kv_namespaces).toBeUndefined()
    expect(config.r2_buckets).toBeUndefined()
  })
})

describe("Durable Object classes of defineServer exports in wrangler.json", () => {
  const migrated = (...names: string[]) => ({ migrations: [{ tag: "v1", new_sqlite_classes: names }] })

  test("the binding is the class name in upper snake case, acronyms included", () => {
    expect(["Counter", "ChatRoom", "HTTPCache", "MyDO", "Room2Chat", "Chat_Room"].map(durableBinding)).toEqual([
      "COUNTER",
      "CHAT_ROOM",
      "HTTP_CACHE",
      "MY_DO",
      "ROOM2_CHAT",
      "CHAT_ROOM",
    ])
  })

  test("a class the app binds is not bound twice; the app's entries stay first", () => {
    const own = {
      ...migrated("Counter", "ChatRoom"),
      durable_objects: { bindings: [{ name: "MINE", class_name: "Counter" }] },
    }
    expect(durableObjects(own, ["Counter", "ChatRoom"])).toEqual({
      durable_objects: {
        bindings: [
          { name: "MINE", class_name: "Counter" },
          { name: "CHAT_ROOM", class_name: "ChatRoom" },
        ],
      },
    })
    expect(durableObjects(own, ["Counter"])).toEqual({})
    expect(durableObjects({}, [])).toEqual({})
  })

  test("a renamed or transferred class counts as migrated", () => {
    const own = {
      migrations: [
        { tag: "v1", renamed_classes: [{ from: "Old", to: "Counter" }] },
        { tag: "v2", transferred_classes: [{ from: "X", from_script: "s", to: "Room" }] },
      ],
    }
    expect(durableObjects(own, ["Counter", "Room"]).durable_objects?.bindings).toEqual([
      { name: "COUNTER", class_name: "Counter" },
      { name: "ROOM", class_name: "Room" },
    ])
  })

  test("a class with no migration fails, and Hamur writes none", () => {
    expect(() => durableObjects({ migrations: [{ tag: "v1", new_sqlite_classes: ["Other"] }] }, ["Counter"])).toThrow(
      `HAMUR_E2136 defineServer exports "Counter" is a Durable Object with no migration in the app's wrangler config; add { "tag": "<tag>", "new_sqlite_classes": ["Counter"] } to migrations`,
    )
    expect(() => durableObjects({}, ["Counter"])).toThrow(
      `HAMUR_E2136 defineServer exports "Counter" is a Durable Object with no migration`,
    )
  })

  test("a binding name the app uses for another binding fails", () => {
    const taken = `HAMUR_E2135 defineServer exports "Counter" needs the binding COUNTER, which the app's wrangler config uses for another binding; bind the class in durable_objects yourself`
    expect(() =>
      durableObjects({ ...migrated("Counter"), kv_namespaces: [{ binding: "COUNTER", id: "1" }] }, ["Counter"]),
    ).toThrow(taken)
    expect(() => durableObjects({ ...migrated("Counter"), vars: { COUNTER: "1" } }, ["Counter"])).toThrow(taken)
    expect(() =>
      durableObjects(
        { ...migrated("Counter"), durable_objects: { bindings: [{ name: "COUNTER", class_name: "Other" }] } },
        ["Counter"],
      ),
    ).toThrow(taken)
    expect(() =>
      durableObjects(
        {
          ...migrated("Counter"),
          durable_objects: { bindings: [{ name: "X", class_name: "Counter", script_name: "elsewhere" }] },
          kv_namespaces: [{ binding: "COUNTER", id: "1" }],
        },
        ["Counter"],
      ),
    ).toThrow(taken)
  })
})

describe("the HamurWebSocket object in wrangler.json", () => {
  const OURS = { name: "HAMUR_WS", class_name: "HamurWebSocket" }
  const MIGRATION = { tag: "hamur-ws-v1", new_sqlite_classes: ["HamurWebSocket"] }
  const NO_MIGRATION = `HAMUR_E2138 the HamurWebSocket object has no migration in the app's wrangler config, which declares its own; add { "tag": "hamur-ws-v1", "new_sqlite_classes": ["HamurWebSocket"] } to migrations in its deploy order`
  const TAKEN =
    "HAMUR_E2137 the binding HAMUR_WS of the HamurWebSocket object is taken by the app's wrangler config; rename the app's binding"

  test("without migrations the build writes hamur-ws-v1, and HAMUR_WS goes after the app's own bindings", () => {
    expect(socketObjectConfig({})).toEqual({ durable_objects: { bindings: [OURS] }, migrations: [MIGRATION] })
    const bindings = [{ name: "ROOM", class_name: "Room" }]
    expect(socketObjectConfig({ durable_objects: { bindings } })).toEqual({
      durable_objects: { bindings: [...bindings, OURS] },
      migrations: [MIGRATION],
    })
  })

  test("the app's own migrations are kept as written when one names the class", () => {
    const migrations = [
      { tag: "v1", new_sqlite_classes: ["Room"] },
      { tag: "v2", new_sqlite_classes: ["HamurWebSocket"] },
    ]
    expect(socketObjectConfig({ migrations })).toEqual({ durable_objects: { bindings: [OURS] } })
  })

  test("the app's own migrations without the class fail the build", () => {
    expect(() => socketObjectConfig({ migrations: [{ tag: "v1", new_sqlite_classes: ["Room"] }] })).toThrow(
      NO_MIGRATION,
    )
  })

  test("the app's HAMUR_WS binding of HamurWebSocket is kept once; HAMUR_WS for anything else fails the build", () => {
    expect(socketObjectConfig({ durable_objects: { bindings: [OURS] } }).durable_objects).toEqual({ bindings: [OURS] })
    expect(() =>
      socketObjectConfig({ durable_objects: { bindings: [{ name: "HAMUR_WS", class_name: "Room" }] } }),
    ).toThrow(TAKEN)
    expect(() => socketObjectConfig({ durable_objects: { bindings: [{ ...OURS, script_name: "other" }] } })).toThrow(
      TAKEN,
    )
    expect(() => socketObjectConfig({ kv_namespaces: [{ binding: "HAMUR_WS", id: "1" }] })).toThrow(TAKEN)
  })
})

describe("a WebSocket route in a cloudflare build", () => {
  const FILES = {
    "app/pages/index.ts": `export default () => "home";`,
    "server/index.ts": `export { chat } from "./chat.ts";\n`,
    "server/chat.ts": `import { defineHandler } from "hamur/server";\nexport const chat = defineHandler({ route: "/_ws/:room", websocket: { message(peer, message) { peer.send(message); } } });\n`,
  }
  const wrangler = async (app: FakeApp) =>
    (await Bun.file(join(app.root, ".output/wrangler.json")).json()) as Record<string, unknown>
  const entry = (app: FakeApp) => Bun.file(join(app.root, ".output/server/index.mjs")).text()

  test("durable (the default) binds HAMUR_WS with hamur-ws-v1 and exports HamurWebSocket", async () => {
    const app = await createApp(
      FILES,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare" }));`,
    )
    try {
      await build(await createContext({ rootDir: app.root }))
      const config = await wrangler(app)
      expect(config.durable_objects).toEqual({ bindings: [{ name: "HAMUR_WS", class_name: "HamurWebSocket" }] })
      expect(config.migrations).toEqual([{ tag: "hamur-ws-v1", new_sqlite_classes: ["HamurWebSocket"] }])
      expect(await entry(app)).toMatch(/export\s*\{[^}]*\bHamurWebSocket\b/)
      await app.write("wrangler.json", JSON.stringify({ migrations: [{ tag: "v1", new_sqlite_classes: ["Room"] }] }))
      await expect(build(await createContext({ rootDir: app.root }))).rejects.toThrow(
        "HAMUR_E2138 the HamurWebSocket object has no migration in the app's wrangler config",
      )
      await app.write(
        "wrangler.json",
        JSON.stringify({
          durable_objects: { bindings: [{ name: "HAMUR_WS", class_name: "Room" }] },
          migrations: [{ tag: "v1", new_sqlite_classes: ["Room", "HamurWebSocket"] }],
        }),
      )
      await expect(build(await createContext({ rootDir: app.root }))).rejects.toThrow(
        "HAMUR_E2137 the binding HAMUR_WS of the HamurWebSocket object is taken by the app's wrangler config; rename the app's binding",
      )
    } finally {
      await app.cleanup()
    }
  }, 120_000)

  test("worker writes no class, binding or migration", async () => {
    const app = await createApp(
      FILES,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare", cloudflare: { websocket: "worker" } }));`,
    )
    try {
      await build(await createContext({ rootDir: app.root }))
      const config = await wrangler(app)
      expect([config.durable_objects, config.migrations]).toEqual([undefined, undefined])
      expect(await entry(app)).not.toMatch(/export\s*\{[^}]*\bHamurWebSocket\b/)
    } finally {
      await app.cleanup()
    }
  }, 120_000)

  test("a server file or a module's door that imports subscribe or presence, with no socket route, binds HAMUR_WS, exports HamurWebSocket and turns on enable_request_signal; a type-only import or a word in a comment does not", async () => {
    const page = { "app/pages/index.ts": `export default () => "home";` }
    const member = await createApp(
      {
        ...page,
        "server/index.ts": `export { roomMembers } from "./live.ts";\n`,
        "server/live.ts": `import { defineHandler } from "hamur/server";\nimport * as server from "hamur/server";\nexport const roomMembers = defineHandler({ live: true, async *handler(input, { signal }) { for await (const list of server.presence(input.topic, { id: input.id }, { signal })) yield list; } });\n`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare" }));`,
    )
    const reader = await createApp(
      {
        ...page,
        "server/index.ts": `export { docEvents } from "./live.ts";\n`,
        "server/live.ts": `import { defineHandler, subscribe } from "hamur/server";\nexport const docEvents = defineHandler({ live: true, async *handler(input, { signal }) { yield null; for await (const message of subscribe(input.topic, { signal })) yield message; } });\n`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare" }));`,
    )
    const module = await createApp(
      {
        ...page,
        "modules/live/module.ts": `import { addServer, defineModule } from "hamur/kit";\nexport default defineModule({ meta: { name: "live" }, setup() { addServer(import.meta.dir + "/server.ts"); } });\n`,
        "modules/live/server.ts": `import { defineServer, presence } from "hamur/server";\nexport default defineServer({});\n`,
      },
      `import live from "./modules/live/module.ts";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare", use: [live()] }));`,
    )
    const none = await createApp(
      {
        ...page,
        "server/index.ts": `export { hello } from "./hello.ts";\n`,
        "server/hello.ts": `import { defineHandler, type HandlerContext } from "hamur/server";\n// subscribe is not used here\nexport const hello = defineHandler({ handler: (_: unknown, _ctx: HandlerContext) => "subscribe" });\n`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare" }));`,
    )
    try {
      await build(await createContext({ rootDir: reader.root }))
      const config = await wrangler(reader)
      expect(config.durable_objects).toEqual({ bindings: [{ name: "HAMUR_WS", class_name: "HamurWebSocket" }] })
      expect(config.migrations).toEqual([{ tag: "hamur-ws-v1", new_sqlite_classes: ["HamurWebSocket"] }])
      expect(await entry(reader)).toMatch(/export\s*\{[^}]*\bHamurWebSocket\b/)
      expect(config.compatibility_flags).toEqual(["nodejs_compat", "enable_request_signal"])
      await build(await createContext({ rootDir: member.root }))
      const members = await wrangler(member)
      expect(members.durable_objects).toEqual({ bindings: [{ name: "HAMUR_WS", class_name: "HamurWebSocket" }] })
      expect(members.compatibility_flags).toEqual(["nodejs_compat", "enable_request_signal"])
      await build(await createContext({ rootDir: module.root }))
      const added = await wrangler(module)
      expect(added.durable_objects).toEqual({ bindings: [{ name: "HAMUR_WS", class_name: "HamurWebSocket" }] })
      expect(added.compatibility_flags).toEqual(["nodejs_compat", "enable_request_signal"])
      await build(await createContext({ rootDir: none.root }))
      const plain = await wrangler(none)
      expect([plain.durable_objects, plain.migrations]).toEqual([undefined, undefined])
      expect(plain.compatibility_flags).toEqual(["nodejs_compat"])
      expect(await entry(none)).not.toMatch(/export\s*\{[^}]*\bHamurWebSocket\b/)
    } finally {
      await reader.cleanup()
      await member.cleanup()
      await module.cleanup()
      await none.cleanup()
    }
  }, 120_000)

  test("cloudflare.websocket must be durable or worker", async () => {
    const app = await createApp(
      FILES,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare", cloudflare: { websocket: "pool" } }));`,
    )
    try {
      await expect(createContext({ rootDir: app.root })).rejects.toThrow(
        'cloudflare.websocket must be "durable" or "worker" (got "pool")',
      )
    } finally {
      await app.cleanup()
    }
  })
})

describe("the cloudflare worker forwards an upgrade to the HamurWebSocket object", () => {
  const UPGRADE: Record<string, string> = {
    connection: "Upgrade",
    upgrade: "websocket",
    "sec-websocket-version": "13",
    "sec-websocket-key": "dGhlIHNhbXBsZSBub25jZQ==",
  }

  function appHandler(hooks: WebSocketHooks & WebSocketOptions, context: Record<string, unknown> = {}) {
    const seen: Request[] = []
    const handler = {
      hooks: {},
      ready: async () => {},
      async fetch(request: Request, platform: { upgrade?: (data: unknown, headers: Headers) => boolean } = {}) {
        seen.push(request)
        const event = createEvent(request, { params: { room: "lobby" } })
        Object.assign(event.context, context)
        const binding: SocketBinding = { hooks, event, route: "/_ws/:room" }
        platform.upgrade?.(binding, event.response.headers)
        return new Response(null, { status: 204 })
      },
    }
    return { seen, handler: handler as unknown as WorkersHandler }
  }

  function namespace() {
    const names: string[] = []
    const forwarded: Request[] = []
    const HAMUR_WS = {
      idFromName: (name: string) => (names.push(name), name),
      get: (id: string) => ({
        fetch: async (request: Request) => (forwarded.push(request), new Response(`object ${id}`)),
      }),
    }
    return { names, forwarded, env: { HAMUR_WS } }
  }

  test("a client-sent x-hamur-socket never reaches the app, and the forwarded one carries route, params, context and protocol to the object named hamur", async () => {
    const { seen, handler } = appHandler({}, { who: "ada", skip: () => 1 })
    const { names, forwarded, env } = namespace()
    const worker = serve(handler, {})
    const spoof = JSON.stringify({
      route: "/_ws/:room",
      params: { room: "evil" },
      context: { who: "mallory" },
      protocol: null,
    })
    const answer = await worker.fetch(
      new Request("http://x/_ws/lobby", {
        headers: { ...UPGRADE, [SOCKET_HEADER]: spoof, "sec-websocket-protocol": "chat" },
      }),
      env,
    )
    expect(await answer.text()).toBe("object hamur")
    expect(seen[0]!.headers.has(SOCKET_HEADER)).toBe(false)
    expect(names).toEqual(["hamur"])
    expect(JSON.parse(forwarded[0]!.headers.get(SOCKET_HEADER)!)).toEqual({
      route: "/_ws/:room",
      params: { room: "lobby" },
      context: { who: "ada" },
      protocol: null,
    })
  })

  test("publish of hamur/server on durable calls the RPC publish of the object named hamur with the last env", async () => {
    const calls: string[] = []
    const env = {
      HAMUR_WS: {
        idFromName: (name: string) => name,
        get: (id: string) => ({
          fetch: async () => new Response(null),
          publish: async (topic: string, data: string) => void calls.push(`${id} ${topic} ${data}`),
        }),
      },
    }
    const worker = serve(appHandler({}).handler, {})
    await worker.fetch(new Request("http://x/"), env)
    await publish("room", { n: 1 })
    expect(calls).toEqual(['hamur room {"n":1}'])
  })

  test("durableName names the object; an empty name or a context JSON refuses answers 500 and reaches no object", async () => {
    const error = spyOn(console, "error").mockImplementation(() => {})
    try {
      const { names, env } = namespace()
      expect(
        await (
          await serve(appHandler({ durableName: (event) => `room-${event.params.room}` }).handler).fetch(
            new Request("http://x/_ws/lobby", { headers: UPGRADE }),
            env,
          )
        ).text(),
      ).toBe("object room-lobby")
      expect(
        (
          await serve(appHandler({ durableName: () => "" }).handler).fetch(
            new Request("http://x/_ws/lobby", { headers: UPGRADE }),
            env,
          )
        ).status,
      ).toBe(500)
      expect(
        (
          await serve(appHandler({}, { big: 1n }).handler).fetch(
            new Request("http://x/_ws/lobby", { headers: UPGRADE }),
            env,
          )
        ).status,
      ).toBe(500)
      expect(names).toEqual(["room-lobby"])
      const logged = error.mock.calls.flat().map(String).join("\n")
      expect(logged).toContain("websocket durableName of /_ws/:room must return a non-empty string (got ")
      expect(logged).toContain("websocket context of /_ws/:room cannot be sent to the HamurWebSocket object: ")
    } finally {
      error.mockRestore()
    }
  })

  test("the header escapes every character above U+007E, and parses back to the same value", () => {
    const forwarded = { route: "/_ws/:room", params: { room: "çay" }, context: { emoji: "🙂" }, protocol: null }
    const header = socketHeader(forwarded)
    expect(/^[\x20-\x7e]*$/.test(header)).toBe(true)
    expect(JSON.parse(header)).toEqual(forwarded)
  })
})

/** A stand-in for V8's structured-clone size, which workerd's `serializeAttachment` caps at 2048: a string with a character above U+00FF takes two bytes per character. */
function cloneBytes(value: unknown): number {
  if (typeof value === "string") return 2 + value.length * (/[^\x00-\xff]/.test(value) ? 2 : 1)
  if (Array.isArray(value)) return 2 + value.reduce((total: number, item) => total + cloneBytes(item), 0)
  if (typeof value === "object" && value !== null)
    return 2 + Object.entries(value).reduce((total, [key, item]) => total + cloneBytes(key) + cloneBytes(item), 0)
  return 9
}

function serializeWithin(socket: { attachment: unknown }) {
  return (value: unknown) => {
    if (cloneBytes(value) > 2048) throw new Error("Serialized attachment exceeds 2048 bytes")
    socket.attachment = structuredClone(value)
  }
}

describe("failures around the HamurWebSocket object are reported, never left silent", () => {
  const FORWARDED = (params: Record<string, string>) => ({
    [SOCKET_HEADER]: JSON.stringify({ route: "/_ws/:room", params, context: {}, protocol: null }),
  })
  const Base = class {
    constructor(_state: unknown, _env: unknown) {}
  }
  const state = { acceptWebSocket() {}, getWebSockets: () => [], waitUntil() {} }
  const binding = (): SocketBinding => ({
    hooks: {},
    event: createEvent(new Request("http://x/_ws/lobby"), { params: { room: "lobby" } }),
    route: "/_ws/:room",
  })
  const objectOf = (socketRoute: WorkersHandler["socketRoute"]) =>
    new (socketObject(Base, { socketRoute } as unknown as WorkersHandler))(state, {})

  function fakeSocket(attachment?: unknown) {
    const socket = {
      attachment,
      readyState: 1,
      closes: [] as Array<[number | undefined, string | undefined]>,
      send() {},
      accept() {},
      addEventListener() {},
      close: (code?: number, reason?: string) => void socket.closes.push([code, reason]),
      serializeAttachment: (value: unknown) => serializeWithin(socket)(value),
      deserializeAttachment: () => socket.attachment,
    }
    return socket
  }

  async function logged(run: () => Promise<void>): Promise<string> {
    const error = spyOn(console, "error").mockImplementation(() => {})
    try {
      await run()
      return error.mock.calls.flat().map(String).join("\n")
    } finally {
      error.mockRestore()
    }
  }

  test("the attachment keeps the upgrade URL without its query, so a long token in it does not cost the socket its state", async () => {
    const pair = [fakeSocket(), fakeSocket()]
    const globals = globalThis as { WebSocketPair?: unknown }
    const previous = globals.WebSocketPair
    globals.WebSocketPair = class {
      0 = pair[0]
      1 = pair[1]
    }
    try {
      const request = new Request(`http://x/_ws/lobby?token=${"a".repeat(4096)}`, {
        headers: FORWARDED({ room: "lobby" }),
      })
      // Bun's Response refuses the 101 only workerd sends; the attachment is written before it
      await objectOf(async () => binding())
        .fetch(request)
        .catch(() => {})
    } finally {
      globals.WebSocketPair = previous
    }
    expect((pair[1]!.attachment as { url: string; params: unknown }).url).toBe("http://x/_ws/lobby")
  })

  test("without WebSocketPair the upgrade rejects with its code", async () => {
    const globals = globalThis as { WebSocketPair?: unknown }
    const previous = globals.WebSocketPair
    delete globals.WebSocketPair
    try {
      await expect(
        objectOf(async () => binding()).fetch(
          new Request("http://x/_ws/lobby", { headers: FORWARDED({ room: "lobby" }) }),
        ),
      ).rejects.toThrow(new DiagnosticError(HAMUR_E2154, {}).message)
    } finally {
      globals.WebSocketPair = previous
    }
  })

  async function accept(headers: Record<string, string>) {
    const pair = [fakeSocket(), fakeSocket()]
    const globals = globalThis as { WebSocketPair?: unknown }
    const previous = globals.WebSocketPair
    globals.WebSocketPair = class {
      0 = pair[0]
      1 = pair[1]
    }
    let status = 0
    const warn = spyOn(console, "warn").mockImplementation(() => {})
    try {
      const log = await logged(async () => {
        // Bun's Response refuses the 101 only workerd sends; a refusal answers before it
        status = await objectOf(async () => binding())
          .fetch(new Request("http://x/_ws/lobby", { headers }))
          .then(
            (response) => response.status,
            () => 101,
          )
      })
      return { status, log, warnings: warn.mock.calls.map((call) => String(call[0])), server: pair[1]! }
    } finally {
      warn.mockRestore()
      globals.WebSocketPair = previous
    }
  }

  test("a context the platform refuses is left out with a warning; params it refuses without context answer 500 at accept", async () => {
    const forwarded = (params: Record<string, string>, context: Record<string, unknown>) => ({
      [SOCKET_HEADER]: socketHeader({ route: "/_ws/:room", params, context, protocol: null }),
    })
    const dropped = await accept(forwarded({ room: "lobby" }, { who: "ı".repeat(1000) }))
    expect(dropped.status).toBe(101)
    expect((dropped.server.attachment as { context?: unknown }).context).toBeUndefined()
    expect(
      dropped.warnings.filter((line) =>
        line.includes(
          diagnostic(
            "HAMUR_W2041",
            "peer context of /_ws/:room is above Cloudflare's 2048-byte socket attachment; it is not kept across hibernation",
          ),
        ),
      ),
    ).toHaveLength(1)

    const refused = await accept(forwarded({ room: "r".repeat(4096) }, {}))
    expect(refused.status).toBe(500)
    expect(refused.log).toContain(
      "WebSocket peer state of /_ws/:room is above Cloudflare's 2048-byte socket attachment; the upgrade is refused",
    )
    expect(refused.server.closes[0]).toEqual([1011, "WebSocket state not kept"])
  })

  test("a stub fetch that throws in the worker answers 500 and is reported", async () => {
    const event = createEvent(new Request("http://x/_ws/lobby", { headers: { upgrade: "websocket" } }), {
      params: { room: "lobby" },
    })
    const handler = {
      hooks: {},
      ready: async () => {},
      async fetch(_request: Request, platform: { upgrade?: (data: unknown, headers: Headers) => boolean } = {}) {
        platform.upgrade?.({ hooks: {}, event, route: "/_ws/:room" }, event.response.headers)
        return new Response(null, { status: 204 })
      },
    } as unknown as WorkersHandler
    const env = {
      HAMUR_WS: {
        idFromName: (name: string) => name,
        get: () => ({ fetch: async () => Promise.reject(new Error("object overloaded")) }),
      },
    }
    let status = 0
    const log = await logged(async () => {
      status = (
        await serve(handler).fetch(new Request("http://x/_ws/lobby", { headers: { upgrade: "websocket" } }), env)
      ).status
    })
    expect(status).toBe(500)
    expect(log).toContain("object overloaded")
  })

  test("socketRoute rejecting in the object answers 500 at accept; on a wake it is reported, the socket closes with 1011 and later events do not throw", async () => {
    let status = 0
    const accepted = await logged(async () => {
      status = (
        await objectOf(() => Promise.reject(new Error("route table failed"))).fetch(
          new Request("http://x/_ws/lobby", { headers: FORWARDED({ room: "lobby" }) }),
        )
      ).status
    })
    expect(status).toBe(500)
    expect(accepted).toContain("route table failed")
    const object = objectOf(() => Promise.reject(new Error("wake failed")))
    const ws = fakeSocket({ id: "p1", route: "/_ws/:room", params: { room: "lobby" }, url: "http://x/_ws/lobby" })
    const woken = await logged(async () => {
      await object.webSocketMessage(ws as unknown as WorkersSocket, "x")
      await object.webSocketClose(ws as unknown as WorkersSocket, 1000, "")
    })
    expect(woken).toContain("wake failed")
    expect(ws.closes[0]).toEqual([1011, "WebSocket route not found"])
  })

  test("a 503 from socketRoute, a failing tenant source, answers 503 at accept and is not reported again", async () => {
    let status = 0
    const accepted = await logged(async () => {
      status = (
        await objectOf(() => Promise.reject(new HamurError({ status: 503 }))).fetch(
          new Request("http://x/_ws/lobby", { headers: FORWARDED({ room: "lobby" }) }),
        )
      ).status
    })
    expect(status).toBe(503)
    expect(accepted).toBe("")
  })

  test("the worker forwards the upgrade's remoteAddress, the object keeps it in the attachment, and a woken peer has it and is among its route's peers", async () => {
    const event = createEvent(new Request("http://x/_ws/lobby", { headers: { upgrade: "websocket" } }), {
      params: { room: "lobby" },
    })
    const forwarded: Request[] = []
    const handler = {
      hooks: {},
      ready: async () => {},
      async fetch(_request: Request, platform: { upgrade?: (data: unknown, headers: Headers) => boolean } = {}) {
        platform.upgrade?.(
          { hooks: {}, event, route: "/_ws/:room", remoteAddress: "203.0.113.9" },
          event.response.headers,
        )
        return new Response(null, { status: 204 })
      },
    } as unknown as WorkersHandler
    const env = {
      HAMUR_WS: {
        idFromName: (name: string) => name,
        get: () => ({ fetch: async (request: Request) => (forwarded.push(request), new Response("object")) }),
      },
    }
    await serve(handler).fetch(new Request("http://x/_ws/lobby", { headers: { upgrade: "websocket" } }), env)
    expect(JSON.parse(forwarded[0]!.headers.get(SOCKET_HEADER)!).remoteAddress).toBe("203.0.113.9")

    const pair = [fakeSocket(), fakeSocket()]
    const globals = globalThis as { WebSocketPair?: unknown }
    const previous = globals.WebSocketPair
    globals.WebSocketPair = class {
      0 = pair[0]
      1 = pair[1]
    }
    try {
      const headers = {
        [SOCKET_HEADER]: JSON.stringify({
          route: "/_ws/:room",
          params: { room: "lobby" },
          context: {},
          protocol: null,
          remoteAddress: "203.0.113.9",
        }),
      }
      await objectOf(async () => binding())
        .fetch(new Request("http://x/_ws/lobby", { headers }))
        .catch(() => {})
    } finally {
      globals.WebSocketPair = previous
    }
    expect((pair[1]!.attachment as { remoteAddress?: string }).remoteAddress).toBe("203.0.113.9")

    const seen: string[] = []
    const object = objectOf(async () => ({
      ...binding(),
      hooks: {
        message: (peer: WebSocketPeer) => void seen.push(`${peer.remoteAddress} ${peer.peers.size} ${peer.readyState}`),
      },
    }))
    const ws = fakeSocket({
      id: "p1",
      route: "/_ws/:room",
      params: { room: "lobby" },
      url: "http://x/_ws/lobby",
      remoteAddress: "203.0.113.9",
    })
    await object.webSocketMessage(ws as unknown as WorkersSocket, "x")
    expect(seen).toEqual(["203.0.113.9 1 1"])
  })
})

describe("the HamurWebSocket object across hibernation", () => {
  const ROUTE = "/_ws/:room"
  const Base = class {
    constructor(_state: unknown, _env: unknown) {}
  }
  const kept = (id: string, extra: Record<string, unknown> = {}) => ({
    id,
    route: ROUTE,
    params: { room: "lobby" },
    url: "http://x/_ws/lobby",
    topics: [],
    context: { who: "ada" },
    ...extra,
  })

  function fakeSocket(attachment: unknown) {
    const socket = {
      attachment,
      readyState: 1,
      sent: [] as unknown[],
      send: (data: unknown) => void socket.sent.push(data),
      accept() {},
      addEventListener() {},
      close: () => void (socket.readyState = 3),
      serializeAttachment: (value: unknown) => serializeWithin(socket)(value),
      deserializeAttachment: () => socket.attachment,
    }
    return socket
  }
  type FakeSocket = ReturnType<typeof fakeSocket>

  function objectOver(sockets: FakeSocket[], hooks: WebSocketHooks) {
    const routed = { calls: 0 }
    const socketRoute = async (
      route: string,
      request: Request,
      params: Record<string, string | string[]>,
      context: Record<string, unknown>,
    ): Promise<SocketBinding> => {
      routed.calls++
      const event = createEvent(request, { params })
      Object.assign(event.context, context)
      return { hooks, event, route }
    }
    const state = { acceptWebSocket() {}, getWebSockets: () => sockets as unknown as WorkersSocket[], waitUntil() {} }
    const Class = socketObject(Base, { socketRoute } as unknown as WorkersHandler)
    return { routed, fresh: () => new Class(state, {}) }
  }
  const as = (socket: FakeSocket) => socket as unknown as WorkersSocket

  test("subscribe and unsubscribe rewrite the attachment; a fresh instance restores every socket once, with its id, params, topics and context, without open, and publish reaches them", async () => {
    const [a, b] = [fakeSocket(kept("p1")), fakeSocket(kept("p2"))]
    const seen: string[] = []
    let opened = 0
    const hooks: WebSocketHooks = {
      open: () => void opened++,
      message(peer, message) {
        if (message === "join") return peer.subscribe("room")
        if (message === "leave") return peer.unsubscribe("room")
        seen.push(
          `${peer.id} ${peer.params.room} ${[...peer.topics]} ${peer.context.who} ${peer.request.url} ${[...peer.request.headers].length} ${peer.peers.size}`,
        )
      },
    }
    const { routed, fresh } = objectOver([a, b], hooks)
    const first = fresh()
    await first.webSocketMessage(as(a), "join")
    await first.webSocketMessage(as(b), "join")
    expect(a.attachment).toEqual(kept("p1", { topics: ["room"] }))
    await first.webSocketMessage(as(b), "leave")
    await first.webSocketMessage(as(b), "join")
    expect(b.attachment).toEqual(kept("p2", { topics: ["room"] }))
    expect(routed.calls).toBe(2)

    const woken = fresh()
    await Promise.all([
      woken.publish("room", "news"),
      woken.webSocketMessage(as(a), "state"),
      woken.webSocketMessage(as(b), "state"),
    ])
    expect(routed.calls).toBe(4)
    expect([a.sent, b.sent]).toEqual([["news"], ["news"]])
    expect(seen.sort()).toEqual([
      "p1 lobby room ada http://x/_ws/lobby 0 2",
      "p2 lobby room ada http://x/_ws/lobby 0 2",
    ])
    expect(opened).toBe(0)
  })

  test("a context that pushes the attachment over 2048 bytes is left out with one warning per route; still over without it, subscribe throws HAMUR_E2156 and the topics stay", async () => {
    const sockets = [
      fakeSocket(kept("p1", { context: { blob: "b".repeat(900) } })),
      fakeSocket(kept("p2", { context: { blob: "b".repeat(900) } })),
    ]
    const results: Array<{ error: string; size: number; failed: boolean }> = []
    const hooks: WebSocketHooks = {
      message(peer) {
        let topic = ""
        try {
          for (let i = 0; i < 20; i++) peer.subscribe((topic = `t${i}`.padEnd(200, "x")))
        } catch (error) {
          results.push({ error: String(error), size: peer.topics.size, failed: peer.topics.has(topic) })
        }
      },
    }
    const object = objectOver(sockets, hooks).fresh()
    const warn = spyOn(console, "warn").mockImplementation(() => {})
    try {
      for (const socket of sockets) await object.webSocketMessage(as(socket), "fill")
      const lines = warn.mock.calls.map((call) => String(call[0]))
      expect(
        lines.filter((line) =>
          line.includes(
            diagnostic(
              "HAMUR_W2041",
              `peer context of ${ROUTE} is above Cloudflare's 2048-byte socket attachment; it is not kept across hibernation`,
            ),
          ),
        ),
      ).toHaveLength(1)
    } finally {
      warn.mockRestore()
    }
    expect(results).toHaveLength(2)
    for (const [i, result] of results.entries()) {
      expect(result.error).toBe(String(new DiagnosticError(HAMUR_E2156, { route: ROUTE })))
      expect(result.failed).toBe(false)
      const attachment = sockets[i]!.attachment as { topics: string[]; context?: unknown }
      expect(attachment.topics).toHaveLength(result.size)
      expect(attachment.context).toBeUndefined()
      expect(cloneBytes(attachment)).toBeLessThanOrEqual(2048)
    }
  })

  test("the platform measures: topics that fit as UTF-8 JSON but not as two-byte strings throw HAMUR_E2156, and the topics stay", async () => {
    for (const head of ["ı".repeat(250), `ı${"x".repeat(249)}`]) {
      const socket = fakeSocket(kept("p1", { context: {} }))
      const results: Array<{ error: string; size: number; failed: boolean }> = []
      const hooks: WebSocketHooks = {
        message(peer) {
          let topic = ""
          try {
            for (let i = 0; i < 5; i++) peer.subscribe((topic = `${i}${head}`))
          } catch (error) {
            results.push({ error: String(error), size: peer.topics.size, failed: peer.topics.has(topic) })
          }
        },
      }
      await objectOver([socket], hooks).fresh().webSocketMessage(as(socket), "fill")
      expect(results).toHaveLength(1)
      expect(results[0]!.error).toBe(String(new DiagnosticError(HAMUR_E2156, { route: ROUTE })))
      expect(results[0]!.failed).toBe(false)
      expect((socket.attachment as { topics: string[] }).topics).toHaveLength(results[0]!.size)
    }
  })

  test("a socket that closed while the object slept is not restored as a live peer: publish skips it and close runs once with no topics", async () => {
    const [open, gone] = [fakeSocket(kept("p1", { topics: ["room"] })), fakeSocket(kept("p2", { topics: ["room"] }))]
    gone.readyState = 3
    const closes: string[] = []
    const hooks: WebSocketHooks = {
      close: (peer, code) => void closes.push(`${peer.id} ${code} ${peer.topics.size} ${peer.peers.size}`),
    }
    const object = objectOver([open, gone], hooks).fresh()
    await object.publish("room", "news")
    expect([open.sent, gone.sent]).toEqual([["news"], []])
    await object.webSocketClose(as(gone), 1000, "")
    expect(closes).toEqual(["p2 1000 0 1"])
  })
})

describe("assets.html_handling follows app.trailingSlash", () => {
  test("ignore, redirect and strict give drop-trailing-slash, always gives force-trailing-slash", async () => {
    for (const [setting, expected] of [
      ["ignore", "drop-trailing-slash"],
      ["redirect", "drop-trailing-slash"],
      ["always", "force-trailing-slash"],
      ["strict", "drop-trailing-slash"],
    ] as const) {
      const app = await createApp(
        { "app/pages/index.ts": `export default () => "<h1>home</h1>";` },
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare", app: { trailingSlash: ${JSON.stringify(setting)} } }));`,
      )
      try {
        await build(await createContext({ rootDir: app.root }))
        expect(
          ((await Bun.file(join(app.root, ".output/wrangler.json")).json()) as { assets: Record<string, unknown> })
            .assets,
        ).toEqual({ html_handling: expected, not_found_handling: "none", directory: "public", binding: "ASSETS" })
      } finally {
        await app.cleanup()
      }
    }
  }, 120_000)
})

describe("source maps over what Cloudflare takes", () => {
  let app: FakeApp
  const wrangler = async () =>
    (await Bun.file(join(app.root, ".output/wrangler.json")).json()) as Record<string, unknown>

  async function rebuild(mapMiB: number, build_?: HamurConfig["build"]): Promise<string[]> {
    const lines: string[] = []
    const warn = console.warn
    console.warn = (line: string) => void lines.push(line)
    const overrides: HamurConfig = {
      ...(build_ ? { build: build_ } : {}),
      hooks: {
        "prerender:done": async () => {
          await Bun.write(join(app.root, ".output/server/index.mjs.map"), new Uint8Array(mapMiB * 1024 * 1024))
        },
      },
    }
    try {
      await build(await createContext({ rootDir: app.root, overrides }))
    } finally {
      console.warn = warn
    }
    return lines.filter((line) => line.includes("HAMUR_W2123"))
  }

  beforeAll(async () => {
    app = await createApp(
      {
        "package.json": JSON.stringify({ name: "big-maps", type: "module" }),
        "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare" }));`,
    )
  })

  afterAll(() => app.cleanup())

  test("maps over 60 MiB are left out of the upload and the build warns with the size", async () => {
    const [warning, ...rest] = await rebuild(61)
    expect(rest).toEqual([])
    expect(warning).toContain("The server source maps are 61 MiB encoded, over the 60 MiB Cloudflare takes")
    expect((await wrangler()).upload_source_maps).toBe(false)
  }, 120_000)

  test("maps over the limit that hold the sources name serverSources, and the default's do not", async () => {
    const [withSources] = await rebuild(61, { sourcemap: { serverSources: true } })
    expect(withSources).toContain("The maps hold the sources of your files: set build.sourcemap.serverSources to false")
    const [without] = await rebuild(61)
    expect(without).toContain('Set build.sourcemap.server to "none" to stop writing them')
    expect(without).not.toContain("serverSources")
  }, 120_000)

  test('build.sourcemap.server "none" writes no map and no upload_source_maps', async () => {
    const lines: string[] = []
    const warn = console.warn
    console.warn = (line: string) => void lines.push(line)
    try {
      await build(await createContext({ rootDir: app.root, overrides: { build: { sourcemap: { server: "none" } } } }))
    } finally {
      console.warn = warn
    }
    expect(lines.filter((line) => line.includes("HAMUR_W2123"))).toEqual([])
    expect(await wrangler()).not.toHaveProperty("upload_source_maps")
    const files = (await readdir(join(app.root, ".output/server"), { recursive: true })).map(String)
    expect(files.filter((file) => file.endsWith(".map"))).toEqual([])
  }, 120_000)

  test("maps under the limit leave upload_source_maps to wrangler", async () => {
    expect(await rebuild(5)).toEqual([])
    expect(await wrangler()).not.toHaveProperty("upload_source_maps")
  }, 120_000)

  test("an upload_source_maps of the app's own wrangler config is kept and not measured", async () => {
    await app.write("wrangler.jsonc", `{ "upload_source_maps": true }`)
    expect(await rebuild(61)).toEqual([])
    expect((await wrangler()).upload_source_maps).toBe(true)
  }, 120_000)
})

describe("subscribe on cloudflare reads the RPC subscribe of the HamurWebSocket object", () => {
  const BEHIND = 'subscribe("doc:42") fell 256 messages behind; the stream ends'
  const Base = class {
    constructor(_state: unknown, _env: unknown) {}
  }
  const state = { acceptWebSocket() {}, getWebSockets: () => [], waitUntil() {} }
  const handler = {
    hooks: {},
    ready: async () => {},
    fetch: async () => new Response(null),
  } as unknown as WorkersHandler
  const newObject = () => new (socketObject(Base, handler))(state, {})

  async function readAll(stream: ReadableStream<Uint8Array>) {
    const read = topicMessageReader()
    const messages: unknown[] = []
    for await (const chunk of stream) messages.push(...read(chunk))
    return messages
  }

  test("a message survives being cut anywhere: text, bytes, a value and the end of a reader behind", () => {
    const sent = [
      { frame: "çay", value: false },
      { frame: new Uint8Array([0, 1, 255]), value: false },
      { frame: '{"n":1}', value: true },
      { frame: "", value: false },
    ]
    const bytes = new Uint8Array([...sent.flatMap((message) => [...encodeTopicMessage(message)]), 3, 0, 0, 0, 0])
    const read = topicMessageReader()
    const got: unknown[] = []
    for (const byte of bytes) got.push(...read(new Uint8Array([byte])))
    expect(got).toEqual([...sent, 3])
    expect(topicMessageReader()(bytes)).toEqual([...sent, 3])
  })

  test("the object's stream carries its publish and its peers' messages from the call on, and ends with the mark once 256 behind", async () => {
    const object = newObject()
    await object.publish("doc:1", "before")
    const stream = object.subscribe("doc:1")
    await object.publish("doc:1", "text")
    await object.publish("doc:1", '{"n":1}', '{"n":1}')
    await object.publish("doc:1", '{"n":1}', '"{\\"n\\":1}"')
    const reader = stream.getReader()
    const read = topicMessageReader()
    const got: unknown[] = []
    while (got.length < 3) got.push(...read((await reader.read()).value!))
    expect(got).toEqual([
      { frame: "text", value: false },
      { frame: '{"n":1}', value: true },
      { frame: '{"n":1}', value: false },
    ])
    await reader.cancel()

    const behind = object.subscribe("doc:42")
    for (let i = 0; i < 300; i++) await object.publish("doc:42", String(i))
    expect((await readAll(behind)).at(-1)).toBe(3)
    expect(() => object.subscribe("")).toThrow("WebSocket topic must be a non-empty string of at most 256 characters")
  })

  test("subscribe of hamur/server on durable yields what publish sends through the object, ends on abort and cancels the stream; a slow reader ends", async () => {
    const object = newObject()
    const cancelled: string[] = []
    const env = {
      HAMUR_WS: {
        idFromName: (name: string) => name,
        get: () => ({
          fetch: async () => new Response(null),
          publish: (topic: string, data: string, json?: string) => object.publish(topic, data, json),
          subscribe: async (topic: string) => {
            const inner = object.subscribe(topic).getReader()
            return new ReadableStream<Uint8Array>({
              async pull(controller) {
                const { done, value } = await inner.read()
                if (done) controller.close()
                else controller.enqueue(value)
              },
              cancel() {
                cancelled.push(topic)
                return inner.cancel()
              },
            })
          },
        }),
      },
    }
    const worker = serve(handler, {})
    await worker.fetch(new Request("http://x/"), env)
    const stop = new AbortController()
    const messages = subscribe("doc:1", { signal: stop.signal })[Symbol.asyncIterator]()
    const first = messages.next()
    await Bun.sleep(10)
    await publish("doc:1", { n: 1 })
    await publish("doc:1", "text")
    await publish("doc:1", new Uint8Array([7]))
    expect((await first).value).toEqual({ n: 1 })
    expect((await messages.next()).value).toBe("text")
    expect((await messages.next()).value).toEqual(new Uint8Array([7]))
    const waiting = messages.next()
    stop.abort()
    expect(await waiting).toEqual({ done: true, value: undefined })
    await Bun.sleep(10)
    expect(cancelled).toEqual(["doc:1"])

    const slow = subscribe("doc:42", { signal: new AbortController().signal })[Symbol.asyncIterator]()
    await Bun.sleep(10)
    for (let i = 0; i < 300; i++) await publish("doc:42", String(i))
    let error: unknown
    try {
      for (;;) if ((await slow.next()).done) break
    } catch (thrown) {
      error = thrown
    }
    expect(error).toEqual(new Error(BEHIND))
  })

  test('with cloudflare.websocket "worker" subscribe throws the refusal at the call', async () => {
    const worker = serve(handler, { websocket: "worker" })
    await worker.fetch(new Request("http://x/"), {})
    expect(() => subscribe("doc:1", { signal: new AbortController().signal })).toThrow(
      new DiagnosticError(HAMUR_E2155, {}),
    )
  })
})

describe("presence on cloudflare joins the list the HamurWebSocket object holds", () => {
  const FULL = 'presence("room:1") has 1000 members, its limit; the join is refused'
  const Base = class {
    constructor(_state: unknown, _env: unknown) {}
  }
  const state = { acceptWebSocket() {}, getWebSockets: () => [], waitUntil() {} }
  const handler = {
    hooks: {},
    ready: async () => {},
    fetch: async () => new Response(null),
  } as unknown as WorkersHandler
  const newObject = () => new (socketObject(Base, handler))(state, {})

  /** The lists on one stream of the RPC `presence`, one per `next()`. */
  function listsOf(stream: ReadableStream<Uint8Array>) {
    const reader = stream.getReader()
    const read = topicMessageReader()
    const got: unknown[] = []
    return {
      reader,
      async next() {
        while (!got.length) {
          for (const message of read((await reader.read()).value!))
            if (message !== 3 && message.value) got.push(JSON.parse(message.frame as string))
        }
        return got.shift()
      },
    }
  }

  test("the object's stream carries the list at once and on every change, cancelling leaves, and a full topic throws the refusal", async () => {
    const object = newObject()
    const ada = listsOf(object.presence("room", { id: "ada" }))
    expect(await ada.next()).toEqual([{ id: "ada" }])
    const bob = listsOf(object.presence("room", { id: "bob", data: { tab: 2 } }))
    expect(await bob.next()).toEqual([{ id: "ada" }, { id: "bob", data: { tab: 2 } }])
    expect(await ada.next()).toEqual([{ id: "ada" }, { id: "bob", data: { tab: 2 } }])
    const adaAgain = listsOf(object.presence("room", { id: "ada" }))
    expect(await adaAgain.next()).toEqual([{ id: "ada" }, { id: "bob", data: { tab: 2 } }])
    await adaAgain.reader.cancel()
    await bob.reader.cancel()
    expect(await ada.next()).toEqual([{ id: "ada" }])
    await ada.reader.cancel()

    for (let i = 0; i < 1000; i++) object.presence("room:1", { id: `m${i}` })
    expect(() => object.presence("room:1", { id: "late" })).toThrow(FULL)

    const watcher = listsOf(object.presence("room:2", { id: "zed" }))
    expect(await watcher.next()).toEqual([{ id: "zed" }])
    const joined = listsOf(object.presence("room:2", { id: "ada" }, "key-1"))
    expect(await joined.next()).toEqual([{ id: "ada" }, { id: "zed" }])
    expect(await watcher.next()).toEqual([{ id: "ada" }, { id: "zed" }])
    object.leavePresence("key-1")
    expect(await watcher.next()).toEqual([{ id: "zed" }])
    expect(await joined.reader.read()).toEqual({ done: true, value: undefined })

    expect(() => object.presence("room:1", { id: "late" }, "refused")).toThrow(FULL)
    const cancelled = listsOf(object.presence("room:2", { id: "eve" }, "cancelled"))
    await cancelled.reader.cancel()
    for (const key of ["refused", "cancelled"]) {
      object.leavePresence(key)
      const held = listsOf(object.presence(`room:${key}`, { id: "bob" }, key))
      expect(await held.next()).toEqual([{ id: "bob" }])
      await held.reader.cancel()
    }
    expect(() => object.presence("", { id: "a" })).toThrow(
      "WebSocket topic must be a non-empty string of at most 256 characters",
    )
  })

  test("presence of hamur/server on durable yields the object's list and leaves on abort through the RPC leavePresence; the object's refusal arrives as the 503", async () => {
    const object = newObject()
    const left: string[] = []
    const env = {
      HAMUR_WS: {
        idFromName: (name: string) => name,
        get: () => ({
          fetch: async () => new Response(null),
          publish: async () => {},
          subscribe: async () => new ReadableStream<Uint8Array>(),
          presenceMembers: async (topic: string) => {
            if (topic === "unreachable") throw new Error("Network connection lost.")
            return object.presenceMembers(topic)
          },
          leavePresence: async (key: string) => {
            left.push(key)
            object.leavePresence(key)
          },
          presence: async (topic: string, member: { id: string }, key: string) => {
            try {
              return object.presence(topic, member, key)
            } catch (error) {
              // Workers RPC carries an error's message, not its class or status.
              throw new Error((error as Error).message)
            }
          },
        }),
      },
    }
    const worker = serve(handler, {})
    await worker.fetch(new Request("http://x/"), env)
    const stop = new AbortController()
    const lists = presence("room", { id: "ada" }, { signal: stop.signal })[Symbol.asyncIterator]()
    expect((await lists.next()).value).toEqual([{ id: "ada" }])
    const bob = listsOf(object.presence("room", { id: "bob" }))
    expect((await lists.next()).value).toEqual([{ id: "ada" }, { id: "bob" }])
    expect(await presenceMembers("room")).toEqual([{ id: "ada" }, { id: "bob" }])
    expect(await presenceMembers("unreachable").catch(({ status, message }) => [status, message])).toEqual([
      503,
      "The presence list cannot be read now; try again",
    ])
    stop.abort()
    expect(await lists.next()).toEqual({ done: true, value: undefined })
    await Bun.sleep(10)
    expect(left).toHaveLength(1)
    expect(await bob.next()).toEqual([{ id: "bob" }])
    await bob.reader.cancel()

    for (let i = 0; i < 1000; i++) object.presence("room:1", { id: `m${i}` })
    const refused = presence("room:1", { id: "late" }, { signal: new AbortController().signal })[Symbol.asyncIterator]()
    let error: unknown
    try {
      await refused.next()
    } catch (thrown) {
      error = thrown
    }
    expect(error).toBeInstanceOf(HamurError)
    expect((error as HamurError).status).toBe(503)
    expect((error as HamurError).message).toBe(FULL)
  })

  test('with cloudflare.websocket "worker" presence throws the refusal at the call', async () => {
    const worker = serve(handler, { websocket: "worker" })
    await worker.fetch(new Request("http://x/"), {})
    expect(() => presence("room", { id: "ada" }, { signal: new AbortController().signal })).toThrow(
      new DiagnosticError(HAMUR_E2155, {}),
    )
    expect(await presenceMembers("room")).toBeUndefined()
  })

  test("without the binding presenceMembers has no list to read", async () => {
    const worker = serve(handler, {})
    await worker.fetch(new Request("http://x/"), {})
    expect(await presenceMembers("room")).toBeUndefined()
  })
})
