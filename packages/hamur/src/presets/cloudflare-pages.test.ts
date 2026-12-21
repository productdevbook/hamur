import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { selectPreset } from "./index.ts"
import { pathGlob } from "./cloudflare-output.ts"
import { globCovers, pagesRoutes, ROUTE_LENGTH, ROUTES_LIMIT } from "./pages-routes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const config = (extra = "") =>
  `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare-pages"${extra} }));`
const routesOf = async (app: FakeApp) =>
  (await Bun.file(join(app.root, ".output/public/_routes.json")).json()) as {
    version: number
    include: string[]
    exclude: string[]
  }
const withFiles = (directories: number, perDirectory: number, name = (n: number) => `d${n}`) =>
  Object.fromEntries(
    Array.from({ length: directories * perDirectory }, (_, n) => [
      `public/${name(n % directories)}/file-${n}.txt`,
      `file ${n}`,
    ]),
  )

describe("the cloudflare-pages preset output", () => {
  let app: FakeApp
  let worker: { fetch(request: Request, env?: unknown, ctx?: unknown): Promise<Response> }

  beforeAll(async () => {
    app = await createApp(
      {
        "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
        "public/robots.txt": "User-agent: *\n",
        "public/img/a.png": "png",
        "/api/runtime": `export default (event) => ({ name: event.runtime.name });`,
      },
      config(),
    )
    await build(await createContext({ rootDir: app.root }))
    worker = (await import(join(app.root, ".output/public/_worker.js/index.js"))).default
  }, 60_000)

  afterAll(() => app.cleanup())

  test("the worker is a directory at public/_worker.js with index.js, and _routes.json excludes the build assets and the public files", async () => {
    const worker = await readdir(join(app.root, ".output/public/_worker.js"))
    expect(worker).toContain("index.js")
    expect(worker).not.toContain("index.mjs")
    const { version, include, exclude } = await routesOf(app)
    expect({ version, include }).toEqual({ version: 1, include: ["/*"] })
    expect(exclude).toEqual(expect.arrayContaining(["/img/a.png", "/robots.txt"]))
    expect(exclude).not.toContain("/_hamur/*")
    expect(exclude.some((rule) => /^\/_hamur\/[^*]+\.js$/.test(rule))).toBe(true)
    expect(await Bun.file(join(app.root, ".output/wrangler.json")).exists()).toBe(false)
  })

  test("the entry exports fetch only, runs as the cloudflare runtime and serves public files through env.ASSETS.fetch", async () => {
    expect(Object.keys(worker)).toEqual(["fetch"])
    const asked: string[] = []
    const env = {
      ASSETS: {
        fetch: async (request: Request) => (asked.push(new URL(request.url).pathname), new Response("User-agent: *\n")),
      },
    }
    const file = await worker.fetch(new Request("http://x/robots.txt"), env, { waitUntil: () => {} })
    expect(await file.text()).toBe("User-agent: *\n")
    expect(asked).toEqual(["/robots.txt"])
    const runtime = await worker.fetch(
      new Request("http://x/api/runtime"),
      { ASSETS: { fetch: async () => new Response("nope", { status: 404 }) } },
      { waitUntil: () => {} },
    )
    expect(await runtime.json()).toEqual({ name: "cloudflare" })
  })

  test("CF_PAGES selects the preset and WORKERS_CI still selects cloudflare", () => {
    expect(selectPreset({ CF_PAGES: "1" })).toBe("cloudflare-pages")
    expect(selectPreset({ WORKERS_CI: "1" })).toBe("cloudflare")
  })
})

describe("_routes.json limits", () => {
  test("300 public files in 12 directories give at most 100 rules, each at most 100 characters, collapsed by directory", async () => {
    const app = await createApp(
      { "app/pages/index.ts": `export default () => "home";`, ...withFiles(12, 25) },
      config(),
    )
    try {
      await build(await createContext({ rootDir: app.root }))
      const { include, exclude } = await routesOf(app)
      expect(include).toEqual(["/*"])
      expect(include.length + exclude.length).toBeLessThanOrEqual(ROUTES_LIMIT)
      expect(exclude.every((rule) => rule.length <= ROUTE_LENGTH)).toBe(true)
      expect(exclude).not.toContain("/_hamur/*")
      expect(exclude.filter((rule) => /^\/d\d+\/\*$/.test(rule)).length).toBeGreaterThan(0)
    } finally {
      await app.cleanup()
    }
  }, 60_000)

  test("a directory a page can answer in is not collapsed, and what does not fit is left to the worker with a warning", () => {
    const files = Array.from({ length: 150 }, (_, n) => `/blog/post-${n}.png`)
    const { exclude, warnings } = pagesRoutes({ files, needed: [], routes: ["/blog/*"] })
    expect(exclude.length).toBe(ROUTES_LIMIT - 1)
    expect(warnings).toHaveLength(1)
  })

  test("a rule of more than 100 characters is left out with a warning", () => {
    const long = `/${"a".repeat(120)}.png`
    const { exclude, warnings } = pagesRoutes({ files: [long, "/b.png"], needed: [], routes: [] })
    expect(exclude).toEqual(["/b.png"])
    expect(warnings[0]).toContain("Cloudflare allows 100 characters")
  })

  test("cloudflarePages.routes replaces the computed lists", async () => {
    const app = await createApp(
      { "app/pages/index.ts": `export default () => "home";`, "public/x.txt": "x" },
      config(`, cloudflarePages: { routes: { include: ["/api/*"], exclude: ["/static/*"] } }`),
    )
    try {
      await build(await createContext({ rootDir: app.root }))
      expect(await routesOf(app)).toEqual({ version: 1, include: ["/api/*"], exclude: ["/static/*"] })
    } finally {
      await app.cleanup()
    }
  }, 60_000)

  test("a cloudflarePages.routes entry longer than Cloudflare allows fails", () => {
    const exclude = [`/${"a".repeat(ROUTE_LENGTH)}`]
    expect(() => pagesRoutes({ files: [], needed: [], routes: [], given: { exclude } })).toThrow(
      "HAMUR_E2145 cloudflarePages.routes.exclude entry",
    )
  })

  test("cloudflarePages.routes with more than 100 rules fails", () => {
    const exclude = Array.from({ length: 100 }, (_, n) => `/p${n}/*`)
    expect(() => pagesRoutes({ files: [], needed: [], routes: [], given: { exclude } })).toThrow(
      "HAMUR_E2146 cloudflarePages.routes has 101 rules; Cloudflare allows 100 include and exclude rules together",
    )
  })
})

const ADMIN_ENV = `import { defineEnv } from "hamur";\nexport default defineEnv({ ADMIN_PASSWORD: { default: "" } });\n`

describe("paths the route rules need on the worker are never excluded", () => {
  const rule = { basicAuth: { username: "admin", password: { "~env": "ADMIN_PASSWORD" } } }
  const guarded = (extra = "") => config(`, routeRules: ${JSON.stringify({ "/private/**": rule })}${extra}`)

  test("a build with a basicAuth rule keeps /private out of _routes.json, even where the limit collapses its siblings", async () => {
    const app = await createApp(
      {
        "app/pages/index.ts": `export default () => "home";`,
        "app/env.ts": ADMIN_ENV,
        ...withFiles(1, 120, () => "private"),
        ...withFiles(4, 30, (n) => `open${n}`),
      },
      guarded(),
    )
    try {
      await build(await createContext({ rootDir: app.root }))
      const { exclude } = await routesOf(app)
      expect(exclude.some((rule) => rule.startsWith("/private"))).toBe(false)
      expect(exclude.some((rule) => /^\/open\d\/\*$/.test(rule))).toBe(true)
      expect(exclude.length + 1).toBeLessThanOrEqual(ROUTES_LIMIT)
    } finally {
      await app.cleanup()
    }
  }, 60_000)

  test("a cloudflarePages.routes exclude over a protected path builds, and the file under the rule is in the worker, not the assets", async () => {
    const app = await createApp(
      { "app/pages/index.ts": `export default () => "home";`, "app/env.ts": ADMIN_ENV, "public/private/a.txt": "a" },
      guarded(`, cloudflarePages: { routes: { exclude: ["/private/*"] } }`),
    )
    try {
      await build(await createContext({ rootDir: app.root }))
      expect((await routesOf(app)).exclude).toEqual(["/private/*"])
      expect(await Bun.file(join(app.root, ".output/public/private/a.txt")).exists()).toBe(false)
      const table = (await import(join(app.root, ".output/public/_worker.js/guarded-files.mjs"))).default
      expect(Object.keys(table)).toEqual(["private/a.txt"])
      expect(atob(table["private/a.txt"].body)).toBe("a")
    } finally {
      await app.cleanup()
    }
  }, 60_000)

  test("an exclude beside a protected page builds", async () => {
    const app = await createApp(
      { "app/pages/index.ts": `export default () => "home";`, "public/admin.css": "a" },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare-pages", routeRules: { "/admin": { basicAuth: { username: "a", password: "a-literal-password" } } }, cloudflarePages: { routes: { exclude: ["/admin.css"] } } }));`,
    )
    try {
      await build(await createContext({ rootDir: app.root }))
      expect((await routesOf(app)).exclude).toEqual(["/admin.css"])
    } finally {
      await app.cleanup()
    }
  }, 60_000)

  test("every request is for the worker when the rules need it everywhere", () => {
    expect(pagesRoutes({ files: ["/a.png"], needed: true, routes: [] }).exclude).toEqual([])
  })
})

describe("what Pages cannot run", () => {
  const TASK = {
    "app/pages/index.ts": `export default () => "home";`,
    "server/tasks/cleanup.ts": `import { defineTask } from "hamur/server";\nexport default defineTask({ run: () => "done" });`,
  }

  async function failure(extra: string): Promise<string> {
    const app = await createApp(TASK, config(extra))
    try {
      await build(await createContext({ rootDir: app.root }))
      return ""
    } catch (error) {
      return (error as Error).message
    } finally {
      await app.cleanup()
    }
  }

  test("scheduledTasks is refused", async () => {
    expect(await failure(`, scheduledTasks: { "@hourly": "cleanup" }`)).toContain(
      'scheduledTasks is not supported on the "cloudflare-pages" preset: Pages has no cron triggers; use the cloudflare preset',
    )
  }, 60_000)

  test("tasks.queue is refused", async () => {
    expect(await failure(`, tasks: { queue: { name: "jobs" } }`)).toContain(
      'tasks.queue is not supported on the "cloudflare-pages" preset: a Pages Function cannot consume a queue; use the cloudflare preset',
    )
  }, 60_000)
})

describe("review fixes", () => {
  const needs = ["/private/*", "/private", "/private/"]

  test("the endpoints the worker answers under /_hamur/ are never excluded, and neither is a directory that holds one", () => {
    const endpoints = ["/_hamur/fn/*", "/_hamur/islands/*", "/_hamur/revalidate", "/_hamur/openapi.json"]
    const files = [...Array.from({ length: 50 }, (_, n) => `/_hamur/chunk-${n}.js`), "/_hamur/fn/1/abc.json"]
    const { exclude } = pagesRoutes({ files, needed: [], routes: endpoints })
    expect(exclude).not.toContain("/_hamur/*")
    expect(exclude).not.toContain("/_hamur/fn/*")
    expect(exclude.every((rule) => !endpoints.some((endpoint) => endpoint === rule))).toBe(true)
    expect(exclude).toContain("/_hamur/fn/1/abc.json")
  })

  test("an include that leaves a protected pattern out fails the build; one that covers it passes", () => {
    expect(() => pagesRoutes({ files: [], needed: needs, routes: [], given: { include: ["/api/*"] } })).toThrow(
      'HAMUR_E2147 cloudflarePages.routes.include does not cover "/private/*", which route rules need the worker for',
    )
    expect(
      pagesRoutes({ files: [], needed: needs, routes: [], given: { include: ["/api/*", "/private*"] } }).include,
    ).toEqual(["/api/*", "/private*"])
    expect(() => pagesRoutes({ files: [], needed: true, routes: [], given: { include: ["/api/*"] } })).toThrow(
      "does not cover",
    )
  })

  test("a collapsed exclusion never takes in a file under an access rule", async () => {
    const app = await createApp(
      {
        "app/pages/index.ts": `export default () => "home";`,
        "public/files/private/x.pdf": "x",
        ...withFiles(1, 130, () => "files/open"),
      },
      config(`, routeRules: { "/files/private/**": { basicAuth: { username: "a", password: "b" } } }`),
    )
    try {
      await build(await createContext({ rootDir: app.root }))
      const { exclude } = await routesOf(app)
      expect(exclude).toContain("/files/open/*")
      expect(exclude.filter((rule) => globCovers(rule, "/files/private/x.pdf"))).toEqual([])
    } finally {
      await app.cleanup()
    }
  }, 60_000)

  test("a directory is not collapsed over the page of its name when the worker answers that page", async () => {
    const files = Array.from({ length: 130 }, (_, n) => `/docs/${n}.txt`)
    expect(pagesRoutes({ files, needed: [], routes: ["/docs"] }).exclude).not.toContain("/docs/*")
    expect(pagesRoutes({ files: [...files, "/docs.html"], needed: [], routes: ["/docs"] }).exclude).toContain("/docs/*")
    const app = await createApp(
      {
        "app/pages/index.ts": `export default () => "home";`,
        "public/docs.html": "docs",
        ...withFiles(1, 130, () => "docs"),
      },
      config(`, routeRules: { "/docs": { basicAuth: { username: "a", password: "b" } } }`),
    )
    try {
      await build(await createContext({ rootDir: app.root }))
      const { exclude } = await routesOf(app)
      expect(exclude.filter((rule) => /^\/docs(?:\.html|\/\*?)?$/.test(rule))).toEqual([])
    } finally {
      await app.cleanup()
    }
  }, 60_000)

  test("globCovers is containment, not overlap", () => {
    expect(globCovers("/*", "/private/*")).toBe(true)
    expect(globCovers("/private/*", "/private/a/*")).toBe(true)
    expect(globCovers("/private/a/*", "/private/*")).toBe(false)
    expect(globCovers("/a", "/*")).toBe(false)
  })

  test("a handler path with params becomes a glob that blocks the collapse of its directory", () => {
    expect(pathGlob("/api/:version/status")).toBe("/api/*/status")
    expect(pathGlob("/files/**:rest")).toBe("/files/*")
    const files = Array.from({ length: 120 }, (_, n) => `/api/v1/schema-${n}.json`)
    const { exclude } = pagesRoutes({ files, needed: [], routes: [pathGlob("/api/:version/status")] })
    expect(exclude).not.toContain("/api/v1/*")
  })

  test("under app.baseURL the public files sit under the base, so a protected directory is kept out", async () => {
    const app = await createApp(
      {
        "app/pages/index.ts": `export default () => "home";`,
        "public/private/secret.pdf": "s",
        "public/open.txt": "o",
        "app/env.ts": ADMIN_ENV,
      },
      config(
        `, app: { baseURL: "/app/" }, routeRules: ${JSON.stringify({ "/private/**": { basicAuth: { username: "admin", password: { "~env": "ADMIN_PASSWORD" } } } })}`,
      ),
    )
    try {
      await build(await createContext({ rootDir: app.root }))
      const { exclude } = await routesOf(app)
      expect(exclude).toContain("/app/open.txt")
      expect(exclude.some((rule) => rule.includes("private"))).toBe(false)
    } finally {
      await app.cleanup()
    }
  }, 60_000)
})
