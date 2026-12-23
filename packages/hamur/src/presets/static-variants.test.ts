import { afterAll, beforeAll, describe, expect, spyOn, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { textOutput } from "../../../../tests/utils/cli-output.ts"
import { generate } from "../cli/commands/build.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import {
  generatePreset,
  getPreset,
  runsOn,
  runtimeName,
  SCHEDULE_PRESETS,
  selectPreset,
  STORAGE_PRESETS,
} from "./index.ts"
import { COMPATIBILITY_DATE } from "./output.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const MARKERS = ["VERCEL", "NETLIFY", "CF_PAGES", "WORKERS_CI", "HAMUR_PRESET", "GITHUB_PAGES", "GITHUB_ACTIONS"]

const FILES = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "public/robots.txt": "User-agent: *\n",
  "/api/echo": `export default () => new Response("echo")`,
}

const RULES = `, routeRules: { "/docs/**": { headers: { "x-docs": "1" } }, "/old": { redirect: { to: "/about", status: 308 } }, "/moved/**": { redirect: "/new/**" } }`
const config = (extra = "") =>
  `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake"${extra} }));`
const list = async (dir: string) =>
  (await readdir(dir, { recursive: true })).map((entry) => entry.split("\\").join("/")).toSorted()

async function generated(
  env: Record<string, string>,
  files: Record<string, string> = FILES,
  extra = RULES,
  values: Record<string, string> = {},
): Promise<{ app: FakeApp; lines: string[] }> {
  const app = await createApp(files, config(extra))
  const saved = Object.fromEntries([...MARKERS, "NODE_ENV"].map((name) => [name, process.env[name]]))
  for (const name of MARKERS) delete process.env[name]
  Object.assign(process.env, env)
  const log = spyOn(console, "log").mockImplementation(() => {})
  try {
    const code = await generate.run({
      root: app.root,
      values,
      positionals: [],
      debug: false,
      config: {},
      out: textOutput(),
    })
    expect(code).toBeUndefined()
    return { app, lines: log.mock.calls.map(([line]) => String(line)) }
  } finally {
    log.mockRestore()
    for (const [name, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  }
}

describe("the choice of hamur generate", () => {
  test("a selected preset's -static variant, else a preset that prerenders, else static", () => {
    expect(generatePreset("vercel")).toBe("vercel-static")
    expect(generatePreset("netlify")).toBe("netlify-static")
    expect(generatePreset("cloudflare")).toBe("cloudflare-static")
    expect(generatePreset("cloudflare-pages")).toBe("cloudflare-pages-static")
    expect(generatePreset("zeabur")).toBe("zeabur-static")
    expect(generatePreset("github-pages")).toBe("github-pages")
    expect(generatePreset("gitlab-pages")).toBe("gitlab-pages")
    expect(generatePreset("static")).toBe("static")
    for (const name of ["bun", "node", "netlify-edge", "render", "unknown"]) expect(generatePreset(name)).toBe("static")
  })

  test("the variants are static builds that no environment selects", () => {
    for (const name of ["vercel-static", "netlify-static", "cloudflare-pages-static", "cloudflare-static"]) {
      const preset = getPreset(name)
      expect({
        target: preset.serverTarget,
        prerender: preset.prerender,
        runtime: runtimeName(name),
        serveStatic: preset.serveStatic,
      }).toEqual({ target: "bun", prerender: { crawl: true }, runtime: "static", serveStatic: false })
    }
    expect(selectPreset({ VERCEL: "1" })).toBe("vercel")
    expect(selectPreset({ NETLIFY: "1" })).toBe("netlify")
    expect(selectPreset({ CF_PAGES: "1" })).toBe("cloudflare-pages")
    expect(selectPreset({ WORKERS_CI: "1" })).toBe("cloudflare")
  })

  test("--preset wins over the selected preset", async () => {
    const { app } = await generated({ VERCEL: "1" }, FILES, "", { preset: "static" })
    try {
      expect(await Bun.file(join(app.root, ".output/public/index.html")).exists()).toBe(true)
      expect(await Bun.file(join(app.root, ".vercel/output/config.json")).exists()).toBe(false)
    } finally {
      await app.cleanup()
    }
  }, 60_000)

  test("with no marker and no preset, generate builds static", async () => {
    const { app } = await generated({})
    try {
      expect(await Bun.file(join(app.root, ".output/public/index.html")).exists()).toBe(true)
      expect(await Bun.file(join(app.root, ".vercel")).exists()).toBe(false)
      expect(await Bun.file(join(app.root, "dist")).exists()).toBe(false)
    } finally {
      await app.cleanup()
    }
  }, 60_000)

  test("a preset in the config is the selected preset: node builds static, github-pages builds itself", async () => {
    const node = await generated({}, FILES, `, preset: "node"`)
    const pages = await generated({}, FILES, `, preset: "github-pages"`)
    try {
      expect(await Bun.file(join(node.app.root, ".output/public/.nojekyll")).exists()).toBe(false)
      expect(await Bun.file(join(node.app.root, ".output/public/index.html")).exists()).toBe(true)
      expect(await Bun.file(join(pages.app.root, ".output/public/.nojekyll")).exists()).toBe(true)
    } finally {
      await node.app.cleanup()
      await pages.app.cleanup()
    }
  }, 60_000)
})

describe("vercel-static", () => {
  let app: FakeApp
  let lines: string[]

  beforeAll(async () => {
    ;({ app, lines } = await generated({ VERCEL: "1" }))
  }, 60_000)

  afterAll(() => app.cleanup())

  test("VERCEL=1 hamur generate writes config.json and static/, and no functions/", async () => {
    const root = join(app.root, ".vercel/output")
    expect((await list(root)).filter((entry) => !entry.includes("/"))).toEqual(["config.json", "static"])
    expect(await list(join(root, "static"))).toEqual(expect.arrayContaining(["index.html", "robots.txt"]))
    expect(await Bun.file(join(root, "static/index.html")).text()).toContain("<h1>home</h1>")
    expect(lines).toContain("[hamur] Vercel output directory: .vercel/output (deploy with: vercel deploy --prebuilt)")
  })

  test("the route rules' headers and redirects are routes, redirects before the files, most specific first", async () => {
    const config = (await Bun.file(join(app.root, ".vercel/output/config.json")).json()) as {
      version: number
      routes: Array<Record<string, unknown>>
    }
    expect(config.version).toBe(3)
    const at = (predicate: (route: Record<string, unknown>) => boolean) => config.routes.findIndex(predicate)
    const header = at((route) => route.src === "^/docs(?:/(.*))?$")
    const old = at((route) => route.src === "^/old/?$")
    const bare = at((route) => route.src === "^/moved/?$")
    const moved = at((route) => route.src === "^/moved(?:/(.*))?$")
    const files = at((route) => route.handle === "filesystem")
    expect(config.routes[header]).toEqual({
      src: "^/docs(?:/(.*))?$",
      caseSensitive: true,
      headers: { "x-docs": "1" },
      continue: true,
    })
    expect(config.routes[old]).toEqual({
      src: "^/old/?$",
      caseSensitive: true,
      status: 308,
      headers: { location: "/about" },
    })
    expect(config.routes[bare]).toEqual({
      src: "^/moved/?$",
      caseSensitive: true,
      status: 307,
      headers: { location: "/new" },
    })
    expect(config.routes[moved]).toEqual({
      src: "^/moved(?:/(.*))?$",
      caseSensitive: true,
      status: 307,
      headers: { location: "/new/$1" },
    })
    expect(header).toBeLessThan(Math.min(old, bare))
    expect(bare).toBeLessThan(moved)
    expect(Math.max(old, moved)).toBeLessThan(files)
    expect(config.routes.some((route) => route.dest !== undefined)).toBe(false)
    expect(config.routes.at(-1)).toEqual({ handle: "filesystem" })
  })

  test("the build says once that Vercel adds the query to a literal redirect", () => {
    const said = lines.filter((line) => line.includes("redirect rules are written as routes in config.json"))
    expect(said).toHaveLength(1)
    expect(said[0]).toContain("Vercel adds the request query to every redirect, one to a literal target too")
  })
})

describe("netlify-static", () => {
  let app: FakeApp
  let lines: string[]

  beforeAll(async () => {
    ;({ app, lines } = await generated({ NETLIFY: "true" }))
  }, 60_000)

  afterAll(() => app.cleanup())

  test("NETLIFY=true hamur generate writes dist/ with _headers and _redirects, and no function", async () => {
    const files = await list(join(app.root, "dist"))
    expect(files).toEqual(expect.arrayContaining(["index.html", "robots.txt", "_headers", "_redirects"]))
    expect(await Bun.file(join(app.root, "dist/_headers")).text()).toContain("x-docs: 1")
    expect(await Bun.file(join(app.root, "dist/_redirects")).text()).toContain("/old /about 308")
    expect(await Bun.file(join(app.root, ".netlify")).exists()).toBe(false)
    expect(lines).toContain("[hamur] Publish directory: dist")
  })
})

describe("cloudflare-pages-static", () => {
  let app: FakeApp
  let lines: string[]

  beforeAll(async () => {
    ;({ app, lines } = await generated({ CF_PAGES: "1" }))
  }, 60_000)

  afterAll(() => app.cleanup())

  test("CF_PAGES=1 hamur generate writes .output/public with _headers and _redirects, and no _worker.js", async () => {
    const files = await list(join(app.root, ".output/public"))
    expect(files).toEqual(expect.arrayContaining(["index.html", "robots.txt", "_headers", "_redirects"]))
    expect(files.some((file) => file.startsWith("_worker.js") || file === "_routes.json")).toBe(false)
    expect(await Bun.file(join(app.root, ".output/public/_redirects")).text()).toContain("/old /about 308")
    expect(lines).toContain("[hamur] Pages output directory: .output/public")
  })
})

describe("cloudflare-static", () => {
  const OWN = {
    name: "my-site",
    main: "src/worker.ts",
    routes: [{ pattern: "example.com", custom_domain: true }],
    vars: { MODE: "docs" },
    assets: { directory: ".output/public", binding: "ASSETS", run_worker_first: ["/api/*"] },
  }

  async function built(
    extra = "",
    wrangler?: Record<string, unknown>,
  ): Promise<{
    app: FakeApp
    wrangler: Record<string, unknown>
    warnings: string[]
    again(): Promise<Record<string, unknown>>
  }> {
    const app = await createApp(FILES, config(`, preset: "cloudflare-static"${extra}`))
    if (wrangler) await app.write("wrangler.jsonc", JSON.stringify(wrangler))
    const warn = spyOn(console, "warn").mockImplementation(() => {})
    try {
      await build(await createContext({ rootDir: app.root }))
      const read = async () =>
        (await Bun.file(join(app.root, ".output/wrangler.json")).json()) as Record<string, unknown>
      return {
        app,
        wrangler: await read(),
        warnings: warn.mock.calls.map(([line]) => String(line)),
        again: async () => {
          await build(await createContext({ rootDir: app.root }))
          return read()
        },
      }
    } catch (error) {
      await app.cleanup()
      throw error
    } finally {
      warn.mockRestore()
    }
  }

  test("the output is public/ with _headers, _redirects and 404.html, the app's keys and no main; the app's directory is replaced with a warning", async () => {
    const { app, wrangler, warnings, again } = await built(RULES, OWN)
    try {
      expect(await list(join(app.root, ".output"))).not.toContain("server")
      expect((await list(join(app.root, ".output"))).filter((entry) => !entry.includes("/"))).toEqual([
        "hamur.json",
        "public",
        "report.json",
        "wrangler.json",
      ])
      expect(await list(join(app.root, ".output/public"))).toEqual(
        expect.arrayContaining(["index.html", "robots.txt", "404.html", "_headers", "_redirects"]),
      )
      expect(wrangler).toEqual({
        name: "my-site",
        routes: OWN.routes,
        vars: OWN.vars,
        compatibility_date: COMPATIBILITY_DATE,
        assets: { html_handling: "drop-trailing-slash", not_found_handling: "404-page", directory: "public" },
      })
      expect(warnings.filter((line) => line.includes("assets.directory"))).toEqual([
        "[hamur] " +
          diagnostic(
            "HAMUR_W2060",
            `assets.directory ".output/public" in the app's wrangler config is replaced by "public"`,
          ),
      ])
      expect(warnings.join("\n")).toContain("The static preset serves files only; these are dropped:")
      expect(await again()).toEqual(wrangler)
    } finally {
      await app.cleanup()
    }
  }, 60_000)

  test("without a wrangler file the name is the project's and a directory of public is quiet", async () => {
    const bare = await built()
    const same = await built("", { assets: { directory: "public" } })
    try {
      expect(bare.wrangler).toEqual({
        name: "fixture",
        compatibility_date: COMPATIBILITY_DATE,
        assets: { html_handling: "drop-trailing-slash", not_found_handling: "404-page", directory: "public" },
      })
      expect(same.warnings.filter((line) => line.includes("assets.directory"))).toEqual([])
    } finally {
      await bare.app.cleanup()
      await same.app.cleanup()
    }
  }, 60_000)

  test("html_handling follows app.trailingSlash: ignore, redirect and strict drop it, always forces it", async () => {
    for (const [setting, expected] of [
      ["ignore", "drop-trailing-slash"],
      ["redirect", "drop-trailing-slash"],
      ["always", "force-trailing-slash"],
      ["strict", "drop-trailing-slash"],
    ] as const) {
      const { app, wrangler, warnings } = await built(`, app: { trailingSlash: ${JSON.stringify(setting)} }`)
      try {
        expect(wrangler.assets).toEqual({
          html_handling: expected,
          not_found_handling: "404-page",
          directory: "public",
        })
        expect(warnings.filter((line) => line.includes("html_handling"))).toEqual([])
      } finally {
        await app.cleanup()
      }
    }
  }, 120_000)

  test("the app's not_found_handling and html_handling win", async () => {
    const { app, wrangler } = await built("", {
      assets: { not_found_handling: "single-page-application", html_handling: "none" },
    })
    try {
      expect(wrangler.assets).toEqual({
        html_handling: "none",
        not_found_handling: "single-page-application",
        directory: "public",
      })
    } finally {
      await app.cleanup()
    }
  }, 60_000)

  const EFFECT = {
    toSlash: "redirect /about to /about/ (307)",
    fromSlash: "redirect /about/ to /about (307)",
    none: "serve no file at /about",
  }
  const CASES: Array<[string, string, string, string | undefined]> = [
    ["ignore", "directory", "auto-trailing-slash", EFFECT.toSlash],
    ["ignore", "preserve", "auto-trailing-slash", EFFECT.toSlash],
    ["strict", "directory", "auto-trailing-slash", EFFECT.toSlash],
    ["ignore", "file", "auto-trailing-slash", undefined],
    ["redirect", "file", "auto-trailing-slash", undefined],
    ["always", "directory", "auto-trailing-slash", undefined],
    ["ignore", "directory", "force-trailing-slash", EFFECT.toSlash],
    ["ignore", "file", "force-trailing-slash", EFFECT.toSlash],
    ["always", "directory", "drop-trailing-slash", EFFECT.fromSlash],
    ["ignore", "directory", "none", EFFECT.none],
    ["always", "directory", "none", EFFECT.none],
    ["ignore", "directory", "drop-trailing-slash", undefined],
    ["always", "directory", "force-trailing-slash", undefined],
  ]

  test("a kept html_handling that redirects the link or serves no file warns once with the exact text; the derived value and auto over file pages do not", async () => {
    for (const [setting, format, value, effect] of CASES) {
      const { app, wrangler, warnings } = await built(
        `, app: { trailingSlash: ${JSON.stringify(setting)} }, prerender: { format: ${JSON.stringify(format)} }`,
        { assets: { html_handling: value } },
      )
      try {
        expect((wrangler.assets as Record<string, unknown>).html_handling).toBe(value)
        const derived = setting === "always" ? "force-trailing-slash" : "drop-trailing-slash"
        const link = setting === "always" ? "/about/" : "/about"
        const expected = effect
          ? [
              `[hamur] ${diagnostic("HAMUR_W2060", `assets.html_handling "${value}" in the app's wrangler config makes Cloudflare ${effect}, while app.trailingSlash "${setting}" links to ${link}; the preset would write "${derived}", so remove the key to get it`)}`,
            ]
          : []
        expect(
          warnings.filter((line) => line.includes("assets.html_handling")),
          `${setting} ${format} ${value}`,
        ).toEqual(expected)
      } finally {
        await app.cleanup()
      }
    }
  }, 300_000)

  test("storage, schedules and server rules are judged as on static", () => {
    expect(runtimeName("cloudflare-static")).toBe("static")
    expect(runsOn(STORAGE_PRESETS.fs!, "cloudflare-static")).toBe(true)
    expect(runsOn(STORAGE_PRESETS["cloudflare-kv"]!, "cloudflare-static")).toBe(false)
    expect(runsOn(SCHEDULE_PRESETS, "cloudflare-static")).toBe(false)
  })
})

describe("WORKERS_CI", () => {
  let app: FakeApp

  beforeAll(async () => {
    ;({ app } = await generated({ WORKERS_CI: "1" }))
  }, 60_000)

  afterAll(() => app.cleanup())

  test("hamur generate builds cloudflare-static: public/ and wrangler.json, no server/", async () => {
    expect((await list(join(app.root, ".output"))).filter((entry) => !entry.includes("/"))).toEqual([
      "hamur.json",
      "public",
      "report.json",
      "wrangler.json",
    ])
    expect((await Bun.file(join(app.root, ".output/wrangler.json")).json()).assets).toEqual({
      html_handling: "drop-trailing-slash",
      not_found_handling: "404-page",
      directory: "public",
    })
  })
})
