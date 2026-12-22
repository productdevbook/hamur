import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdir, rm } from "node:fs/promises"
import { addBuildLogSink, type LogRecord } from "../log/index.ts"
import { dirname, join, resolve, sep } from "node:path"
import { createApp, publicDotfiles, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { parse } from "../shared/serialize.ts"
import { ruleFiles, ruleFileWarnings } from "./rule-files.ts"
import { writeNetlifyConfig } from "./netlify-output.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { posix } from "../../../../tests/utils/paths.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const routeRules = {
  "/about": { prerender: true },
  "/blog/**": { headers: { "x-section": "blog" } },
  "/blog/featured": { noindex: true },
  "/api/*": { headers: { "x-api": "1" } },
  "/old/**": { redirect: "/new/**" },
  "/old/special": { redirect: { to: "/special", status: 301 } },
  "/go/*": { redirect: "/elsewhere" },
}

const SECURITY_BLOCK =
  "/*\n  x-content-type-options: nosniff\n  referrer-policy: strict-origin-when-cross-origin\n  x-frame-options: SAMEORIGIN\n\n"

const HEADERS = `${SECURITY_BLOCK}/_hamur/*
  Cache-Control: public, max-age=31536000, immutable

/blog
  x-section: blog

/blog/*
  x-section: blog

/api/*
  x-api: 1

/_version.json
  cache-control: no-cache

/blog/featured
  x-robots-tag: noindex
`

const REDIRECTS = `/old/special /special 301
/go/:p1 /elsewhere 307
/old/* /new/:splat 307
/old /new/ 307
`

/** A server route whose body ends 30 ms after its first chunk, a storage read, and a server plugin with a memory span exporter. */
const TRACED_FILES = {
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

interface BuildOptions {
  extra?: string
  files?: Record<string, string>
}

async function built(
  preset: string,
  rules: Record<string, unknown> = routeRules,
  options: BuildOptions = {},
): Promise<FakeApp> {
  const app = await createApp(
    {
      ...options.files,
      "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
      "app/pages/about.ts": `export default () => "<h1>about</h1>";`,
      "public/robots.txt": "User-agent: *\n",
      "public/.env": "SECRET=1",
      "public/.git/config": "[core]",
      "public/a/.hidden": "x",
      "public/.well-known/security.txt": "Contact: mailto:a@example.com\n",
      "/api/hello": `export default (event) => { event.waitUntil(Promise.resolve("later")); return { hello: "world" }; };`,
      "/api/ip": `import { getRequestIP } from "hamur/server";
export default (event) => ({ ip: getRequestIP(event) ?? null });`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, routeRules: ${JSON.stringify(rules)}${options.extra ?? ""} }));`,
  )
  try {
    await build(await createContext({ rootDir: app.root }))
  } catch (error) {
    await app.cleanup()
    throw error
  }
  return app
}

describe("the netlify preset output", () => {
  let app: FakeApp

  beforeAll(async () => {
    app = await built("netlify")
    await rm(join(app.root, ".output"), { recursive: true, force: true })
  })

  afterAll(() => app.cleanup())

  test("dist/ has public files, client assets, prerendered pages, _headers and _redirects", async () => {
    const dist = join(app.root, "dist")
    expect(await Bun.file(join(dist, "robots.txt")).text()).toBe("User-agent: *\n")
    expect(await Bun.file(join(dist, "about/index.html")).text()).toContain("<h1>about</h1>")
    expect((await readdir(join(dist, "_hamur"))).some((file) => file.endsWith(".js"))).toBe(true)
    expect(await Bun.file(join(dist, "_headers")).text()).toBe(HEADERS)
    expect(await Bun.file(join(dist, "_redirects")).text()).toBe(REDIRECTS)
  })

  test("dist/ has no public/ dotfile except below .well-known/", async () => {
    const dist = join(app.root, "dist")
    expect(await publicDotfiles(dist)).toEqual([])
    expect(await Bun.file(join(dist, ".well-known/security.txt")).exists()).toBe(true)
  })

  test("the function is in the Frameworks API directory and routes every path to it, files first", async () => {
    const dir = join(app.root, ".netlify/v1/functions/server")
    const text = await Bun.file(join(dir, "server.mjs")).text()
    expect(text).toBe(
      `export { default } from "./app/index.mjs";\nexport const config = {"nodeVersion":"26","path":"/*","preferStatic":true};\n`,
    )
    expect(await Bun.file(join(dir, "app/index.mjs")).exists()).toBe(true)
    expect(await Bun.file(join(app.root, ".netlify/v1/config.json")).exists()).toBe(false)
    expect(await Bun.file(join(app.root, "netlify.toml")).exists()).toBe(false)
    expect(await Bun.file(join(app.root, ".netlify/functions-internal/server.mjs")).exists()).toBe(false)
  })

  test("every relative import under the function's directory resolves inside it", async () => {
    const dir = join(app.root, ".netlify/v1/functions/server")
    const files = (await readdir(dir, { recursive: true })).filter((file) => /\.(?:mjs|js)$/.test(file))
    expect(files).toContain("server.mjs")
    let imports = 0
    for (const file of files) {
      const source = await Bun.file(join(dir, file)).text()
      for (const match of source.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)["'](\.{1,2}\/[^"']+)["']/g)) {
        const target = resolve(dirname(join(dir, file)), match[1]!)
        expect(target.startsWith(dir + sep)).toBe(true)
        expect(await Bun.file(target).exists()).toBe(true)
        imports++
      }
    }
    expect(imports).toBeGreaterThan(0)
  })

  test("with .output/ deleted, server.mjs answers a request given a context", async () => {
    const mod = await import(join(app.root, ".netlify/v1/functions/server/server.mjs"))
    expect(mod.config).toEqual({ nodeVersion: "26", path: "/*", preferStatic: true })
    const waited: Promise<unknown>[] = []
    const response: Response = await mod.default(new Request("http://x/api/hello"), {
      waitUntil: (promise: Promise<unknown>) => waited.push(promise),
    })
    expect(await response.json()).toEqual({ hello: "world" })
    expect(await Promise.all(waited)).toContain("later")
    const home: Response = await mod.default(new Request("http://x/"), {})
    expect(home.status).toBe(200)
    expect(await home.text()).toContain("<h1>home</h1>")
    expect((await mod.default.fetch(new Request("http://x/"))).status).toBe(200)
  })

  test("a caching rule sends Cache-Control and Netlify-CDN-Cache-Control; other presets only Cache-Control", async () => {
    const value = "public, s-maxage=60, stale-while-revalidate=31536000"
    for (const [preset, cdn] of [
      ["netlify", value],
      ["vercel", null],
      ["cloudflare", null],
    ] as const) {
      const cached = await built(preset, { "/api/hello": { swr: 60 } })
      try {
        const mod = await import(join(cached.root, ".output/server/index.mjs"))
        const response: Response = await mod.default.fetch(new Request("http://x/api/hello"))
        expect([
          preset,
          response.headers.get("cache-control"),
          response.headers.get("netlify-cdn-cache-control"),
        ]).toEqual([preset, value, cdn])
      } finally {
        await cached.cleanup()
      }
    }
  })

  test("getRequestIP is the context's ip", async () => {
    const mod = await import(join(app.root, ".netlify/v1/functions/server/server.mjs"))
    const ip = async (context?: object) =>
      (
        await mod.default(new Request("http://x/api/ip", { headers: { "x-forwarded-for": "198.51.100.1" } }), context)
      ).json()
    expect(await ip({ ip: "203.0.113.7" })).toEqual({ ip: "203.0.113.7" })
    expect(await ip({})).toEqual({ ip: null })
    expect(await ip()).toEqual({ ip: null })
  })

  test("white space in a pattern or in a redirect target is refused with its code", async () => {
    for (const [rules, message] of [
      [
        { "/a b": { headers: { "x-a": "1" } } },
        'HAMUR_E2149 Route rule pattern "/a b" cannot contain whitespace for _headers/_redirects',
      ],
      [
        { "/x": { redirect: "/a b" } },
        'HAMUR_E2149 Route rule redirect "/a b" cannot contain whitespace for _redirects',
      ],
    ] as const) {
      const app = await createApp(
        { "app/pages/index.ts": `export default () => "<h1>home</h1>";` },
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "netlify", routeRules: ${JSON.stringify(rules)} }));`,
      )
      try {
        const hamur = await createContext({ rootDir: app.root })
        expect(() => ruleFiles(hamur)).toThrow(message)
      } finally {
        await app.cleanup()
      }
    }
  })

  test("a .netlify/v1/config.json that is not an object fails the images settings with its code", async () => {
    const app = await createApp(
      { "app/pages/index.ts": `export default () => "<h1>home</h1>";`, ".netlify/v1/config.json": "[]" },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "netlify", netlify: { config: { images: { remote_images: ["https://example.com/.*"] } } } }));`,
    )
    try {
      await expect(writeNetlifyConfig(await createContext({ rootDir: app.root }))).rejects.toThrow(
        "HAMUR_E2143 .netlify/v1/config.json is not a JSON object",
      )
    } finally {
      await app.cleanup()
    }
  })

  test("a line break in a header value fails the build", async () => {
    await expect(built("netlify", { "/x": { headers: { "x-a": "1\nInjected: 2" } } })).rejects.toThrow(
      'HAMUR_E2148 Route rule header value "1\\nInjected: 2" cannot contain a line break',
    )
  })
})

describe("the netlify function flushes spans through context.waitUntil", () => {
  test("the response resolves before the exporter is called; the promise context.waitUntil got resolves after it has the request's spans", async () => {
    const app = await built(
      "netlify",
      {},
      { extra: ", server: { tracing: { sample: 1, otlp: false } }", files: TRACED_FILES },
    )
    try {
      const mod = await import(join(app.root, ".netlify/v1/functions/server/server.mjs"))
      const exported = () => (globalThis as { __spans?: string[] }).__spans ?? []
      const waited: Promise<unknown>[] = []
      const response: Response = await mod.default(new Request("http://x/api/slow"), {
        waitUntil: (promise: Promise<unknown>) => waited.push(promise),
      })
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
    } finally {
      await app.cleanup()
    }
  })
})

describe("netlify.functions", () => {
  const read = async (app: FakeApp) => Bun.file(join(app.root, ".netlify/v1/functions/server/server.mjs")).text()

  test("is written into the function's config as a literal; path and preferStatic keep the preset's values", async () => {
    const app = await built(
      "netlify",
      {},
      { extra: `, netlify: { functions: { region: "fra", memory: "2gb", path: "/x", preferStatic: false } }` },
    )
    try {
      const text = await read(app)
      expect(text).toContain(
        `export const config = {"nodeVersion":"26","region":"fra","memory":"2gb","path":"/*","preferStatic":true};\n`,
      )
      const literal = /^export const config = (\{.*\});$/m.exec(text)
      expect(JSON.parse(literal![1]!)).toEqual({
        nodeVersion: "26",
        region: "fra",
        memory: "2gb",
        path: "/*",
        preferStatic: true,
      })
      expect(text.split("\n").filter((line) => line.startsWith("export "))).toHaveLength(2)
      expect((await import(join(app.root, ".netlify/v1/functions/server/server.mjs"))).config).toEqual({
        nodeVersion: "26",
        region: "fra",
        memory: "2gb",
        path: "/*",
        preferStatic: true,
      })
    } finally {
      await app.cleanup()
    }
  })

  test("a value that is not an object is a config error", async () => {
    await expect(built("netlify", {}, { extra: `, netlify: { functions: "fra" }` })).rejects.toThrow(
      "netlify.functions must be an object",
    )
    await expect(built("netlify", {}, { extra: `, netlify: { functions: [] }` })).rejects.toThrow(
      "netlify.functions must be an object",
    )
  })
})

describe("the netlify build and an earlier build's function", () => {
  const legacy = `export { default } from "../../.output/server/index.mjs";\n`

  test("removes .netlify/functions-internal/server.mjs and the directory when it is then empty", async () => {
    const app = await built("netlify", {}, { files: { ".netlify/functions-internal/server.mjs": legacy } })
    try {
      expect(await Bun.file(join(app.root, ".netlify/functions-internal/server.mjs")).exists()).toBe(false)
      expect((await readdir(join(app.root, ".netlify"))).sort()).toEqual(["v1"])
    } finally {
      await app.cleanup()
    }
  })

  test("keeps the directory when it holds other files", async () => {
    const app = await built(
      "netlify",
      {},
      {
        files: {
          ".netlify/functions-internal/server.mjs": legacy,
          ".netlify/functions-internal/other.mjs": "export default 1;\n",
        },
      },
    )
    try {
      expect(await readdir(join(app.root, ".netlify/functions-internal"))).toEqual(["other.mjs"])
    } finally {
      await app.cleanup()
    }
  })

  test("a second build replaces the function directory", async () => {
    const app = await built("netlify")
    try {
      await Bun.write(join(app.root, ".netlify/v1/functions/server/app/stale.mjs"), "export {};\n")
      await build(await createContext({ rootDir: app.root }))
      expect(await Bun.file(join(app.root, ".netlify/v1/functions/server/app/stale.mjs")).exists()).toBe(false)
      expect(await Bun.file(join(app.root, ".netlify/v1/functions/server/server.mjs")).exists()).toBe(true)
    } finally {
      await app.cleanup()
    }
  })
})

describe("the cloudflare preset rule files", () => {
  let app: FakeApp

  beforeAll(async () => {
    app = await built("cloudflare")
  })

  afterAll(() => app.cleanup())

  test("_headers and _redirects go into the assets directory", async () => {
    expect(await Bun.file(join(app.root, ".output/public/_headers")).text()).toBe(HEADERS)
    expect(await Bun.file(join(app.root, ".output/public/_redirects")).text()).toBe(REDIRECTS)
  })
})

describe("one entry per path in _redirects and _headers", () => {
  test("the most specific redirect for a path wins and later lines for it are dropped", async () => {
    const app = await built("netlify", { "/old/**": { redirect: "/new/**" }, "/old": { redirect: "/elsewhere" } })
    try {
      expect(await Bun.file(join(app.root, "dist/_redirects")).text()).toBe(
        "/old /elsewhere 307\n/old/* /new/:splat 307\n",
      )
    } finally {
      await app.cleanup()
    }
  })

  test("app.trailingSlash always adds a 308 line for each static page and none for the root", async () => {
    const app = await built(
      "netlify",
      { "/old": { redirect: "/new" } },
      { extra: `, app: { trailingSlash: "always" }` },
    )
    try {
      expect(await Bun.file(join(app.root, "dist/_redirects")).text()).toBe("/old /new 307\n/about /about/ 308\n")
    } finally {
      await app.cleanup()
    }
  })

  test("a path the redirects file lists gets no second line from a route rule or from app.trailingSlash", async () => {
    const entries = [
      { from: "/guides", to: "/guides/introduction/", status: 302 },
      { from: "/old", to: "/elsewhere", status: 301 },
    ]
    for (const [preset, out] of [
      ["netlify", "dist/_redirects"],
      ["cloudflare", ".output/public/_redirects"],
    ] as const) {
      const app = await built(
        preset,
        { "/old": { redirect: "/new" } },
        {
          extra: `, redirects: "redirects.json", app: { trailingSlash: "always" }`,
          files: {
            "redirects.json": JSON.stringify(entries),
            "app/pages/guides/index.ts": `export default () => "<h1>guides</h1>";`,
          },
        },
      )
      try {
        expect(await Bun.file(join(app.root, out)).text()).toBe(
          "/guides /guides/introduction/ 302\n/old /elsewhere 301\n/about /about/ 308\n",
        )
      } finally {
        await app.cleanup()
      }
    }
  })

  test("app.history hash ends _redirects with a rewrite of every path to index.html", async () => {
    const app = await built(
      "netlify",
      { "/old": { redirect: "/new" } },
      { extra: `, ssr: false, app: { history: "hash" }` },
    )
    try {
      expect(await Bun.file(join(app.root, "dist/_redirects")).text()).toBe("/old /new 307\n/* /index.html 200\n")
    } finally {
      await app.cleanup()
    }
  })

  test("a rewrite rule is a 200 line of _redirects, after the redirects; static also writes the target's page at an exact source", async () => {
    const rules = { "/go": { redirect: "/about" }, "/old/**": { rewrite: "/new/**" }, "/legacy": { rewrite: "/about" } }
    const netlify = await built("netlify", rules)
    try {
      expect(await Bun.file(join(netlify.root, "dist/_redirects")).text()).toBe(
        "/go /about 307\n/legacy /about 200\n/old/* /new/:splat 200\n/old /new/ 200\n",
      )
    } finally {
      await netlify.cleanup()
    }
    const files = await built("static", rules)
    try {
      expect(await Bun.file(join(files.root, ".output/public/_redirects")).text()).toBe(
        "/legacy /about 200\n/go /about 307\n/old/* /new/:splat 200\n/old /new/ 200\n",
      )
      const legacy = await Bun.file(join(files.root, ".output/public/legacy/index.html")).text()
      expect(legacy).toContain("<h1>about</h1>")
      expect((parse(legacy.match(/id="__hamur_payload">(.*?)<\/script>/)![1]!) as { rewrite?: string }).rewrite).toBe(
        "/about",
      )
    } finally {
      await files.cleanup()
    }
  })

  test("header blocks of one path are merged, the more specific value replacing a header of the same name", async () => {
    const app = await built("netlify", {
      "/x/**": { headers: { "x-a": "1", "x-b": "1" } },
      "/x": { headers: { "x-a": "2" } },
    })
    try {
      const headers = await Bun.file(join(app.root, "dist/_headers")).text()
      expect(headers).toBe(
        `${SECURITY_BLOCK}/_hamur/*\n  Cache-Control: public, max-age=31536000, immutable\n\n/x\n  x-a: 2\n  x-b: 1\n\n/x/*\n  x-a: 1\n  x-b: 1\n\n/_version.json\n  cache-control: no-cache\n`,
      )
      expect(headers.split("\n").filter((line) => line === "/x")).toHaveLength(1)
    } finally {
      await app.cleanup()
    }
  })
})

describe("rewrite and proxy lines in _redirects", () => {
  const rules = {
    "/old": { redirect: "/about" },
    "/docs/**": { rewrite: "/**" },
    "/p/:id": { rewrite: "/posts/:id" },
    "/up/**": { proxy: "https://up.example.com/v1/**" },
    "/q": { rewrite: "/about?x=1" },
    "/held/**": { proxy: "https://up.example.com/**", cors: true },
  }

  test("netlify answers a rewrite and an external proxy with 200 lines after the redirects; what the function must do stays out", async () => {
    const app = await built("netlify", rules)
    try {
      expect(await Bun.file(join(app.root, "dist/_redirects")).text()).toBe(
        [
          "/old /about 307",
          "/p/:id /posts/:id 200",
          "/docs/* /:splat 200",
          "/docs / 200",
          "/up/* https://up.example.com/v1/:splat 200",
          "/up https://up.example.com/v1/ 200",
          "",
        ].join("\n"),
      )
    } finally {
      await app.cleanup()
    }
  })

  test("cloudflare answers a rewrite with a 200 line and leaves every proxy to the worker", async () => {
    const app = await built("cloudflare", rules)
    try {
      expect(await Bun.file(join(app.root, ".output/public/_redirects")).text()).toBe(
        ["/old /about 307", "/p/:id /posts/:id 200", "/docs/* /:splat 200", "/docs / 200", ""].join("\n"),
      )
    } finally {
      await app.cleanup()
    }
  })

  test("a rewrite under an access rule, or behind a more specific redirect the function keeps, stays out", async () => {
    const app = await built("netlify", {
      "/docs/**": { rewrite: "/**" },
      "/docs/private/**": { basicAuth: { username: "u", password: "p" } },
      "/a/**": { rewrite: "/b/**" },
      "/a/x": [{ when: { has: [{ type: "cookie", key: "beta" }] }, redirect: "/beta" }],
    })
    try {
      expect(await Bun.file(join(app.root, "dist/_redirects")).exists()).toBe(false)
    } finally {
      await app.cleanup()
    }
  })
})

describe("Cloudflare's documented limits on _headers and _redirects", () => {
  const rules: Record<string, unknown> = {}
  for (let i = 0; i < 2101; i++) rules[`/r${i}`] = { redirect: `/t${i}` }
  for (let i = 0; i < 101; i++) rules[`/h${i}`] = { headers: { "x-n": String(i) } }

  async function warnings(preset: string, ruleSet: Record<string, unknown>): Promise<string[]> {
    const lines: string[] = []
    const warn = console.warn
    console.warn = (line: string) => void lines.push(line)
    try {
      await (await built(preset, ruleSet)).cleanup()
    } finally {
      console.warn = warn
    }
    return lines.filter((line) => line.startsWith("[hamur] HAMUR_W2070 _"))
  }

  test("cloudflare and static warn once per limit, naming the file, the count and the limit", async () => {
    const expected = [
      "[hamur] " +
        diagnostic("HAMUR_W2070", "_headers has 104 rules; Cloudflare reads the first 100 and ignores the rest"),
      "[hamur] " +
        diagnostic(
          "HAMUR_W2070",
          "_redirects has 2101 static rules; Cloudflare reads the first 2000 and ignores the rest",
        ),
    ]
    expect(await warnings("cloudflare", rules)).toEqual(expected)
    expect(await warnings("static", rules)).toEqual(expected)
  })

  test("netlify is not checked, and a rule set within the limits is quiet", async () => {
    expect(await warnings("netlify", rules)).toEqual([])
    expect(await warnings("cloudflare", { "/a": { redirect: "/b" }, "/c": { headers: { "x-n": "1" } } })).toEqual([])
  })

  test("dynamic redirects and long lines have their own limits", () => {
    const dynamic = Array.from({ length: 101 }, (_, i) => `/d${i}/* /t/:splat 307`).join("\n")
    const long = `/a /${"x".repeat(1000)} 307`
    expect(ruleFileWarnings({ headers: "", redirects: `${dynamic}\n${long}\n` })).toEqual([
      "_redirects has 101 dynamic rules; Cloudflare reads the first 100 and ignores the rest",
      "_redirects has 1 line over 1000 characters; Cloudflare does not accept them",
    ])
    expect(ruleFileWarnings({ headers: `/a\n  x-long: ${"y".repeat(2000)}\n`, redirects: "" })).toEqual([
      "_headers has 1 line over 2000 characters; Cloudflare does not accept them",
    ])
  })
})

describe("the security headers in the platform files", () => {
  const headersFile: Record<string, string> = {
    netlify: "dist/_headers",
    cloudflare: ".output/public/_headers",
    static: ".output/public/_headers",
  }
  const embed = { "/embed/**": { headers: { "x-frame-options": false, "x-other": false, "x-kept": "1" } } }

  async function output(
    preset: string,
    rules: Record<string, unknown>,
    options: BuildOptions = {},
  ): Promise<{ file: string; warnings: string[] }> {
    const lines: string[] = []
    const warn = console.warn
    console.warn = (line: string) => void lines.push(line)
    let app: FakeApp | undefined
    try {
      app = await built(preset, rules, options)
      const file =
        preset === "vercel"
          ? await Bun.file(join(app.root, ".vercel/output/config.json")).text()
          : await Bun.file(join(app.root, headersFile[preset]!)).text()
      return { file, warnings: lines.filter((line) => line.includes("headers.")) }
    } finally {
      console.warn = warn
      await app?.cleanup()
    }
  }

  for (const preset of ["netlify", "cloudflare", "static"]) {
    test(`${preset}: _headers starts with a /* block of the three lines after the app's own public/_headers lines`, async () => {
      const { file } = await output(preset, {}, { files: { "public/_headers": "/*\n  X-Mine: yes\n" } })
      expect(file).toStartWith(`/*\n  X-Mine: yes\n# Generated by Hamur\n${SECURITY_BLOCK}/_hamur/*\n`)
    })

    if (preset === "cloudflare") {
      test("cloudflare: a rule false or string for a security header detaches the default with `! name` in its block, without a warning", async () => {
        const removed = await output(preset, embed)
        expect(removed.file).toStartWith(SECURITY_BLOCK)
        expect(removed.file).toContain(
          "/embed\n  ! x-frame-options\n  x-kept: 1\n\n/embed/*\n  ! x-frame-options\n  x-kept: 1\n",
        )
        expect(removed.file).not.toContain("x-other")
        expect(removed.warnings).toEqual([])
        const replaced = await output(preset, { "/embed/**": { headers: { "X-Frame-Options": "ALLOWALL" } } })
        expect(replaced.file).toContain(
          "/embed\n  ! X-Frame-Options\n  X-Frame-Options: ALLOWALL\n\n/embed/*\n  ! X-Frame-Options\n  X-Frame-Options: ALLOWALL\n",
        )
        expect(replaced.warnings).toEqual([])
      })
      continue
    }

    test(`${preset}: a rule false leaves the header out of its block and warns once per pattern and security header`, async () => {
      const { file, warnings } = await output(preset, embed)
      expect(file).toStartWith(SECURITY_BLOCK)
      expect(file).toContain("/embed\n  x-kept: 1\n\n/embed/*\n  x-kept: 1\n")
      expect(file).not.toContain("x-other")
      expect(warnings).toEqual([
        "[hamur] " +
          diagnostic(
            "HAMUR_W2067",
            `Route rule "/embed/**" headers.x-frame-options is false: files the ${preset} platform serves under it keep the default; the function's answers do not.`,
          ),
      ])
    })

    test(`${preset}: a rule string for a security header is written in its block and warns that the platform joins it with the default`, async () => {
      const { file, warnings } = await output(preset, {
        "/embed/**": { headers: { "X-Frame-Options": "ALLOWALL", "x-kept": "1" } },
      })
      expect(file).toContain("/embed\n  X-Frame-Options: ALLOWALL\n  x-kept: 1\n")
      expect(file).not.toContain("! ")
      expect(warnings).toEqual([
        "[hamur] " +
          diagnostic(
            "HAMUR_W2067",
            `Route rule "/embed/**" headers.X-Frame-Options replaces a security header: files the ${preset} platform serves under it send the default and this value joined ("SAMEORIGIN, ALLOWALL"); the function's answers do not. Set server.securityHeaders["x-frame-options"] to false to leave it to your rules.`,
          ),
      ])
    })

    test(`${preset}: server.securityHeaders: false writes neither the block nor the warning; an object changes the block`, async () => {
      const off = await output(preset, embed, { extra: ", server: { securityHeaders: false }" })
      expect(off.file).toStartWith("/_hamur/*\n")
      expect(off.file).not.toContain("x-frame-options")
      expect(off.warnings).toEqual([])
      const changed = await output(
        preset,
        {},
        { extra: `, server: { securityHeaders: { "X-Frame-Options": false, "Permissions-Policy": "camera=()" } }` },
      )
      expect(changed.file).toStartWith(
        "/*\n  x-content-type-options: nosniff\n  referrer-policy: strict-origin-when-cross-origin\n  permissions-policy: camera=()\n\n/_hamur/*\n",
      )
    })

    test(`${preset}: the typed keys of server.securityHeaders are written resolved into the block`, async () => {
      const typed = await output(
        preset,
        {},
        {
          extra: `, server: { securityHeaders: { hsts: true, permissionsPolicy: { camera: [], geolocation: ["self"] }, crossOriginOpenerPolicy: "same-origin" } }`,
        },
      )
      expect(typed.file).toStartWith(
        "/*\n  x-content-type-options: nosniff\n  referrer-policy: strict-origin-when-cross-origin\n  x-frame-options: SAMEORIGIN\n  strict-transport-security: max-age=63072000\n  permissions-policy: camera=(), geolocation=(self)\n  cross-origin-opener-policy: same-origin\n\n/_hamur/*\n",
      )
    })
  }

  test("vercel: vercelRoutes starts with the security headers for every path; a rule false warns; securityHeaders: false writes neither", async () => {
    const on = await output("vercel", embed)
    const routes = (JSON.parse(on.file) as { routes: Array<Record<string, unknown>> }).routes
    expect(routes[0]).toEqual({
      src: "^/.*$",
      caseSensitive: true,
      headers: {
        "x-content-type-options": "nosniff",
        "referrer-policy": "strict-origin-when-cross-origin",
        "x-frame-options": "SAMEORIGIN",
      },
      continue: true,
    })
    expect(routes.find((route) => route.src === "^/embed(?:/(.*))?$")).toEqual({
      src: "^/embed(?:/(.*))?$",
      caseSensitive: true,
      headers: { "x-kept": "1" },
      continue: true,
    })
    expect(on.warnings).toEqual([
      "[hamur] " +
        diagnostic(
          "HAMUR_W2067",
          `Route rule "/embed/**" headers.x-frame-options is false: files the vercel platform serves under it keep the default; the function's answers do not.`,
        ),
    ])
    const off = await output("vercel", embed, { extra: ", server: { securityHeaders: false }" })
    expect(
      (JSON.parse(off.file) as { routes: Array<Record<string, unknown>> }).routes.some(
        (route) => route.src === "^/.*$" && "headers" in route,
      ),
    ).toBe(false)
    expect(off.warnings).toEqual([])
  })
})

describe("scheduledTasks on netlify", () => {
  let app: FakeApp
  let functions: string

  beforeAll(async () => {
    app = await built(
      "netlify",
      {},
      {
        files: {
          "server/tasks/tick.ts": `import { defineTask } from "hamur/server";
export default defineTask({ run: (_, ctx) => { (globalThis.__ticks ??= []).push(ctx.cron); } });`,
        },
        extra: `, scheduledTasks: { "@daily": "tick", "0 9 * * MON": ["tick", "tick"], "*/15 * * * *": "tick" }`,
      },
    )
    functions = join(app.root, ".netlify/v1/functions")
  })

  afterAll(() => app.cleanup())

  test("one hamur-cron-<n>.mjs per expression exports its Netlify schedule", async () => {
    const schedules: unknown[] = []
    for (const n of [0, 1, 2]) schedules.push((await import(join(functions, `hamur-cron-${n}.mjs`))).config)
    expect(schedules).toEqual(
      ["0 0 * * *", "0 9 * * 1", "*/15 * * * *"].map((schedule) => ({ nodeVersion: "26", schedule })),
    )
    expect(await Bun.file(join(functions, "hamur-cron-3.mjs")).exists()).toBe(false)
  })

  test("calling a function's handler runs the expression's tasks through the server bundle", async () => {
    const ticks = () => (globalThis as unknown as { __ticks: string[] }).__ticks
    await rm(join(app.root, ".output"), { recursive: true, force: true })
    const second = await import(join(functions, "hamur-cron-1.mjs"))
    await second.default(new Request("http://x/.netlify/functions/hamur-cron-1"))
    expect(ticks()).toEqual(["0 9 * * MON", "0 9 * * MON"])
    ticks().length = 0
    const first = await import(join(functions, "hamur-cron-0.mjs"))
    await first.default(new Request("http://x/.netlify/functions/hamur-cron-0"))
    expect(ticks()).toEqual(["@daily"])
  })

  test("a later build removes a cron function the config no longer has", async () => {
    await Bun.write(join(functions, "hamur-cron-9.mjs"), "stale")
    await build(await createContext({ rootDir: app.root }))
    expect(await Bun.file(join(functions, "hamur-cron-9.mjs")).exists()).toBe(false)
    expect(await Bun.file(join(functions, "hamur-cron-0.mjs")).exists()).toBe(true)
  })
})

describe("netlify cron functions", () => {
  test("ctx.waitUntil work settles before the handler returns", async () => {
    const app = await built(
      "netlify",
      {},
      {
        files: {
          "server/tasks/slow.ts": `import { defineTask } from "hamur/server";
export default defineTask({ run: (_, ctx) => { ctx.waitUntil(new Promise((resolve) => setTimeout(() => { (globalThis.__late ??= []).push("done"); resolve(); }, 50))); } });`,
        },
        extra: `, scheduledTasks: { "@hourly": "slow" }`,
      },
    )
    try {
      const mod = await import(join(app.root, ".netlify/v1/functions/hamur-cron-0.mjs"))
      await mod.default(new Request("http://x/"), { waitUntil: () => {} })
      expect((globalThis as unknown as { __late: string[] }).__late).toEqual(["done"])
    } finally {
      await app.cleanup()
    }
  })

  test("a task a cron runs that calls enqueue has the enqueued run awaited before the handler returns", async () => {
    const app = await built(
      "netlify",
      {},
      {
        files: {
          "server/tasks/parent.ts": `import { defineTask, enqueue } from "hamur/server";
export default defineTask({ run: async () => { await enqueue("child", { n: 1 }); } });`,
          "server/tasks/child.ts": `import { defineTask } from "hamur/server";
export default defineTask({ run: async () => { await new Promise((resolve) => setTimeout(resolve, 50)); (globalThis.__child ??= []).push("done"); } });`,
        },
        extra: `, scheduledTasks: { "@hourly": "parent" }`,
      },
    )
    try {
      const mod = await import(join(app.root, ".netlify/v1/functions/hamur-cron-0.mjs"))
      await mod.default(new Request("http://x/"), {})
      expect((globalThis as unknown as { __child: string[] }).__child).toEqual(["done"])
    } finally {
      await app.cleanup()
    }
  })

  test("the cron functions carry the user's netlify.functions settings and the server assets include, but not path or preferStatic", async () => {
    const app = await built(
      "netlify",
      {},
      {
        files: {
          "server/assets/data/big.bin": "x".repeat(1024 * 1024 + 1),
          "server/tasks/tick.ts": `import { defineTask } from "hamur/server";
export default defineTask({ run: () => {} });`,
        },
        extra: `, scheduledTasks: { "@hourly": "tick" }, netlify: { functions: { region: "fra", includedFiles: ["own/**"], path: "/x" } }`,
      },
    )
    try {
      const server = (await import(join(app.root, ".netlify/v1/functions/server/server.mjs"))).config
      expect(server.includedFiles).toEqual(["own/**", "app/assets/**"])
      const cron = (await import(join(app.root, ".netlify/v1/functions/hamur-cron-0.mjs"))).config
      expect(cron).toEqual({
        nodeVersion: "26",
        region: "fra",
        includedFiles: ["own/**", "server/app/assets/**"],
        schedule: "0 * * * *",
      })
    } finally {
      await app.cleanup()
    }
  })
})

test("_headers on netlify gives a shell path private, no-store and no-store CDN headers over a wider rule; cloudflare's assets-only _headers gets none", async () => {
  const rules = `routeRules: { "/**": { headers: { "cache-control": "public, max-age=600" } }, "/product": { prerender: "shell" }, "/shop/**": { prerender: "shell" } }`
  const netlify = await createApp(
    { "app/pages/index.ts": `export default () => "home";` },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "netlify", ${rules} }));`,
  )
  const cloudflare = await createApp(
    { "app/pages/index.ts": `export default () => "home";` },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare", ${rules} }));`,
  )
  try {
    const shell =
      "  cache-control: private, no-store\n  cdn-cache-control: no-store\n  netlify-cdn-cache-control: no-store\n"
    const { headers } = ruleFiles(await createContext({ rootDir: netlify.root }))
    expect(headers).toContain(`/product\n${shell}`)
    expect(headers).toContain(`/shop\n${shell}`)
    expect(headers).toContain(`/shop/*\n${shell}`)
    expect(headers).toContain("  cache-control: public, max-age=600\n")
    expect(ruleFiles(await createContext({ rootDir: cloudflare.root })).headers).not.toContain("no-store")
  } finally {
    await netlify.cleanup()
    await cloudflare.cleanup()
  }
})

describe("cache tag headers and the CDN purge", () => {
  const TAGGED = { "/api/hello": { cache: { maxAge: 60, tags: ["posts"] } } }
  const PUBLISH = {
    "POST /api/publish": `import { revalidateTag } from "hamur/server";\nexport default async () => { await revalidateTag("posts"); return "ok"; };`,
  }

  test("a tagged answer carries netlify-cache-tag on netlify and vercel-cache-tag on vercel; cloudflare, whose Worker answers no edge cache keeps, sends none to the visitor", async () => {
    const value = "posts,path:/api/hello,layout:/api/hello,layout:/api,layout:/"
    const names = ["cache-tag", "netlify-cache-tag", "vercel-cache-tag"]
    for (const [preset, header] of [
      ["cloudflare", undefined],
      ["netlify", "netlify-cache-tag"],
      ["vercel", "vercel-cache-tag"],
    ] as const) {
      const app = await built(preset, TAGGED)
      try {
        const mod = await import(join(app.root, ".output/server/index.mjs"))
        for (let i = 0; i < 2; i++) {
          const response: Response = await mod.default.fetch(new Request("http://x/api/hello"))
          expect([preset, ...names.map((name) => response.headers.get(name))]).toEqual([
            preset,
            ...names.map((name) => (name === header ? value : null)),
          ])
          await response.body?.cancel()
        }
      } finally {
        await app.cleanup()
      }
    }
  }, 60_000)

  test('with a mocked fetch, revalidateTag("posts") on netlify sends one purge with the function\'s SITE_ID and NETLIFY_PURGE_API_TOKEN', async () => {
    const app = await built("netlify", TAGGED, { files: PUBLISH })
    const saved = { SITE_ID: process.env.SITE_ID, NETLIFY_PURGE_API_TOKEN: process.env.NETLIFY_PURGE_API_TOKEN }
    const realFetch = globalThis.fetch
    const purges: Array<{ url: string; authorization: string | null; body: string }> = []
    globalThis.fetch = Object.assign(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const request = new Request(input, init)
        if (new URL(request.url).hostname !== "api.netlify.com") return realFetch(input, init)
        purges.push({
          url: request.url,
          authorization: request.headers.get("authorization"),
          body: await request.text(),
        })
        return new Response("", { status: 202 })
      },
      { preconnect: realFetch.preconnect },
    ) as typeof fetch
    process.env.SITE_ID = "site-of-the-c624-test"
    process.env.NETLIFY_PURGE_API_TOKEN = "netlify-purge-token-of-the-c624-test"
    try {
      const mod = await import(join(app.root, ".netlify/v1/functions/server/server.mjs"))
      const waited: Promise<unknown>[] = []
      const response: Response = await mod.default(new Request("http://x/api/publish", { method: "POST" }), {
        waitUntil: (promise: Promise<unknown>) => waited.push(promise),
      })
      expect(await response.text()).toBe("ok")
      await Promise.all(waited)
      expect(purges).toHaveLength(1)
      expect(purges[0]!.url).toBe("https://api.netlify.com/api/v1/purge")
      expect(purges[0]!.authorization).toBe("Bearer netlify-purge-token-of-the-c624-test")
      expect(purges[0]!.body).toContain('"cache_tags":["posts"]')
      expect(JSON.parse(purges[0]!.body)).toEqual({ site_id: "site-of-the-c624-test", cache_tags: ["posts"] })
    } finally {
      globalThis.fetch = realFetch
      for (const name of ["SITE_ID", "NETLIFY_PURGE_API_TOKEN"] as const) {
        if (saved[name] === undefined) delete process.env[name]
        else process.env[name] = saved[name]
      }
      await app.cleanup()
    }
  }, 30_000)

  test("another host's credentials warn at build and stay out of the output; the preset's own literal token reaches only its server bundle, with a warning that never prints it", async () => {
    const purge = `, server: { cdnPurge: { netlify: { siteId: "site-1", token: "netlify-token-of-the-c624-build" }, vercel: { projectId: "prj_1", token: "vercel-token-of-the-c624-build" } } }`
    const records: LogRecord[] = []
    const remove = addBuildLogSink({ write: (record) => void records.push(record) })
    const app = await built("netlify", TAGGED, { extra: purge }).finally(remove)
    try {
      expect(
        records.map((record) => record.msg).filter((msg) => /^HAMUR_W\d{4} server\.cdnPurge/.test(String(msg))),
      ).toEqual([
        diagnostic(
          "HAMUR_W2078",
          'server.cdnPurge.netlify.token is a literal string, which the build writes into the server output; use env("NAME") to read it at server start',
        ),
        diagnostic("HAMUR_W2077", "server.cdnPurge.vercel is read by the vercel preset only"),
      ])
      expect(JSON.stringify(records)).not.toContain("netlify-token-of-the-c624-build")
      const texts: Array<[string, string]> = []
      for (const dir of ["dist", ".netlify", ".output"]) {
        for (const file of await readdir(join(app.root, dir), { recursive: true }).catch(() => [] as string[])) {
          if (/\.(m?js|json|html)$/.test(file))
            texts.push([posix(`${dir}/${file}`), await Bun.file(join(app.root, dir, file)).text()])
        }
      }
      expect(texts.filter(([, text]) => text.includes("vercel-token-of-the-c624-build")).map(([file]) => file)).toEqual(
        [],
      )
      const holding = texts.filter(([, text]) => text.includes("netlify-token-of-the-c624-build")).map(([file]) => file)
      expect(holding.length).toBeGreaterThan(0)
      expect(
        holding.every((file) => file.startsWith(".netlify/v1/functions/server/") || file.startsWith(".output/server/")),
      ).toBe(true)
    } finally {
      await app.cleanup()
    }
  }, 30_000)

  test('an env("NAME") token builds without the literal-token warning', async () => {
    const records: LogRecord[] = []
    const remove = addBuildLogSink({ write: (record) => void records.push(record) })
    const app = await built("netlify", TAGGED, {
      extra: `, server: { cdnPurge: { netlify: { token: { "~env": "NETLIFY_PURGE_TOKEN" } } } }`,
      files: {
        "app/env.ts": `import { defineEnv } from "hamur";\nexport default defineEnv({ NETLIFY_PURGE_TOKEN: { default: "" } });\n`,
      },
    }).finally(remove)
    try {
      expect(records.filter((record) => /^(HAMUR_W\d{4} )?server\.cdnPurge/.test(String(record.msg)))).toEqual([])
    } finally {
      await app.cleanup()
    }
  }, 30_000)
})
