import { describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { createApp } from "../../../../tests/utils/app.ts"
import { addBuildLogSink, type LogRecord } from "../log/index.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { fs, memory, redis, sqlite } from "../storage/index.ts"
import { globCovers } from "./pages-routes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const FILES = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "app/pages/about.ts": `export default () => "<h1>about</h1>";`,
  "public/robots.txt": "User-agent: *\n",
  "/api/hello": `export default () => ({ ok: true });`,
}

async function built(
  config: string,
  files: Record<string, string> = FILES,
): Promise<{ root: string; cleanup(): Promise<void> }> {
  const app = await createApp(
    files,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", ${config} }));`,
  )
  try {
    await build(await createContext({ rootDir: app.root }))
  } catch (error) {
    await app.cleanup()
    throw error
  }
  return app
}

async function nodeImports(dir: string): Promise<Array<{ file: string; imports: string[] }>> {
  const files = (await readdir(dir, { recursive: true })).filter((file) => /\.(mjs|js)$/.test(file))
  return Promise.all(
    files.map(async (file) => ({
      file,
      imports: (await Bun.file(join(dir, file)).text()).match(/(?:from|import)\s*\(?\s*["']node:[^"']+["']/g) ?? [],
    })),
  ).then((all) => all.filter((entry) => entry.imports.length))
}

/** Vercel bundles an Edge Function to CJS; Bun's bundler refuses a top-level await in that format with the same error, so a clean build of the file as `cjs` means the file has none. */
async function cjsErrors(file: string): Promise<string[]> {
  const result = await Bun.build({ entrypoints: [file], format: "cjs", target: "browser", throw: false })
  return result.logs.filter((log) => log.level === "error").map((log) => log.message)
}

describe("netlify-edge", () => {
  test("netlify.edge: true writes one Edge Function with a config export that excludes the public files and keeps the /_hamur/ endpoints", async () => {
    const app = await built(`netlify: { edge: true }, routeRules: { "/about": { prerender: true } }`)
    try {
      // Netlify takes every module at the top of the folder as a function
      expect(await readdir(join(app.root, ".netlify/v1/edge-functions"))).toEqual(["server"])
      const dir = join(app.root, ".netlify/v1/edge-functions/server")
      expect((await readdir(dir)).toSorted()).toEqual(["guarded-files.mjs", "server.mjs"])
      expect(await Bun.file(join(app.root, ".netlify/edge-functions/manifest.json")).exists()).toBe(false)
      const source = await Bun.file(join(dir, "server.mjs")).text()
      const config = JSON.parse(
        /const __hamurNetlifyEdgeConfig = (\{.*\});\nexport \{ __hamurNetlifyEdgeConfig as config \};\s*$/s.exec(
          source,
        )![1]!,
      ) as { path: string; excludedPath: string[] }
      expect(config.path).toBe("/*")
      expect(config.excludedPath).toContain("/robots.txt")
      expect(config.excludedPath).toContain("/about")
      expect(config.excludedPath).not.toContain("/_hamur/*")
      expect(config.excludedPath.some((path) => path.startsWith("/_hamur/fn") || path === "/_hamur/*")).toBe(false)
      expect(source).not.toContain("sourceMappingURL")
      expect(await Bun.file(join(app.root, "dist/robots.txt")).exists()).toBe(true)
    } finally {
      await app.cleanup()
    }
  }, 60_000)

  test("--preset netlify-edge is the same as the key, and its server answers as an Edge Function", async () => {
    const app = await built(`preset: "netlify-edge"`)
    try {
      const entry = (await import(join(app.root, ".output/server/index.mjs"))).default
      const waited: Promise<unknown>[] = []
      const response = await entry(new Request("http://x/"), {
        ip: "203.0.113.9",
        waitUntil: (promise: Promise<unknown>) => void waited.push(promise),
      })
      expect(response.status).toBe(200)
      expect(await response.text()).toContain("<h1>home</h1>")
      expect((await entry.fetch(new Request("http://x/api/hello"))).status).toBe(200)
    } finally {
      await app.cleanup()
    }
  }, 60_000)

  test("past 100 public files the exclusions collapse by directory and never swallow a worker endpoint", async () => {
    const files: Record<string, string> = { ...FILES }
    for (let n = 0; n < 130; n++) files[`public/img/${n}.png`] = "x"
    const app = await built(`preset: "netlify-edge"`, files)
    try {
      const source = await Bun.file(join(app.root, ".netlify/v1/edge-functions/server/server.mjs")).text()
      const { excludedPath } = JSON.parse(
        /const __hamurNetlifyEdgeConfig = (\{.*\});\nexport \{ __hamurNetlifyEdgeConfig as config \};\s*$/s.exec(
          source,
        )![1]!,
      ) as { excludedPath: string[] }
      expect(excludedPath.length).toBeLessThanOrEqual(100)
      expect(excludedPath).toContain("/img/*")
      expect(excludedPath).not.toContain("/*")
    } finally {
      await app.cleanup()
    }
  }, 60_000)

  test("a collapsed exclusion never takes in a file under an access rule", async () => {
    const files: Record<string, string> = { ...FILES, "public/files/private/x.pdf": "x" }
    for (let n = 0; n < 130; n++) files[`public/files/open/${n}.txt`] = "x"
    const app = await built(
      `preset: "netlify-edge", routeRules: { "/files/private/**": { basicAuth: { username: "a", password: "b" } } }`,
      files,
    )
    try {
      const source = await Bun.file(join(app.root, ".netlify/v1/edge-functions/server/server.mjs")).text()
      const { excludedPath } = JSON.parse(/const __hamurNetlifyEdgeConfig = (\{.*\});\n/.exec(source)![1]!) as {
        excludedPath: string[]
      }
      expect(excludedPath).toContain("/files/open/*")
      expect(excludedPath.filter((rule) => globCovers(rule, "/files/private/x.pdf"))).toEqual([])
    } finally {
      await app.cleanup()
    }
  }, 60_000)

  test("a directory is not collapsed over the other forms of a guarded page of its name", async () => {
    const files: Record<string, string> = { ...FILES, "public/docs.html": "docs" }
    for (let n = 0; n < 130; n++) files[`public/docs/${n}.txt`] = "x"
    const app = await built(
      `preset: "netlify-edge", routeRules: { "/docs": { basicAuth: { username: "a", password: "b" } } }`,
      files,
    )
    try {
      const source = await Bun.file(join(app.root, ".netlify/v1/edge-functions/server/server.mjs")).text()
      const { excludedPath } = JSON.parse(/const __hamurNetlifyEdgeConfig = (\{.*\});\n/.exec(source)![1]!) as {
        excludedPath: string[]
      }
      expect(excludedPath.filter((rule) => /^\/docs(?:\.html|\/\*?)?$/.test(rule))).toEqual([])
    } finally {
      await app.cleanup()
    }
  }, 60_000)

  test("the bundle imports no node: module", async () => {
    const app = await built(`preset: "netlify-edge"`)
    try {
      expect(await nodeImports(join(app.root, ".output/server"))).toEqual([])
      expect(await nodeImports(join(app.root, ".netlify/v1/edge-functions"))).toEqual([])
      expect(await cjsErrors(join(app.root, ".output/server/index.mjs"))).toEqual([])
    } finally {
      await app.cleanup()
    }
  }, 60_000)

  test("a bun-only or node-only storage driver fails the build, naming what it runs on", async () => {
    for (const [driver, mount] of [
      ["fs", fs({ base: ".data" })],
      ["sqlite", sqlite({ path: "x.db" })],
      ["redis", redis()],
    ] as const) {
      const created = await createApp(
        {},
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "netlify-edge", storage: ${JSON.stringify({ data: mount })} }));`,
      )
      try {
        await expect(build(await createContext({ rootDir: created.root }))).rejects.toThrow(
          `Storage mount "data" uses the "${driver}" driver, which the "netlify-edge" preset cannot run (it runs on: `,
        )
      } finally {
        await created.cleanup()
      }
    }
  }, 60_000)
})

describe("vercel edge", () => {
  test('vercel.runtime: "edge" writes an edge .vc-config.json over a browser-target bundle', async () => {
    const app = await built(`preset: "vercel", vercel: { runtime: "edge" }`)
    try {
      const func = join(app.root, ".vercel/output/functions/__hamur.func")
      expect(await Bun.file(join(func, ".vc-config.json")).json()).toEqual({ runtime: "edge", entrypoint: "index.mjs" })
      expect(await nodeImports(func)).toEqual([])
      expect(await cjsErrors(join(func, "index.mjs"))).toEqual([])
      expect(await Bun.file(join(func, "index.mjs")).text()).not.toMatch(/process\.(stdout|stderr)\.write/)
      const entry = (await import(join(func, "index.mjs"))).default
      const response = await entry(new Request("http://x/"), { waitUntil() {} })
      expect(response.status).toBe(200)
    } finally {
      await app.cleanup()
    }
  }, 60_000)

  test('a rule function: { runtime: "edge" } builds a second browser-target bundle for its paths and leaves the node function', async () => {
    const app = await built(
      `preset: "vercel", routeRules: { "/api/**": { function: { runtime: "edge", regions: ["fra1"] } } }`,
    )
    try {
      const out = join(app.root, ".vercel/output")
      const main = await Bun.file(join(out, "functions/__hamur.func/.vc-config.json")).json()
      expect(main.runtime).toBe("nodejs26.x")
      const second = (await readdir(join(out, "functions"))).find((name) => /^__hamur-[0-9a-f]{8}\.func$/.test(name))!
      expect(await Bun.file(join(out, "functions", second, ".vc-config.json")).json()).toEqual({
        runtime: "edge",
        entrypoint: "index.mjs",
        regions: ["fra1"],
      })
      expect(await nodeImports(join(out, "functions", second))).toEqual([])
      expect(await cjsErrors(join(out, "functions", second, "index.mjs"))).toEqual([])
      const { routes } = await Bun.file(join(out, "config.json")).json()
      expect(
        routes.some(
          (route: Record<string, string>) =>
            route.dest === `/${second.replace(".func", "")}` && route.src === "^/api(?:/(.*))?$",
        ),
      ).toBe(true)
    } finally {
      await app.cleanup()
    }
  }, 60_000)

  const mapsOf = async (dir: string) =>
    (await readdir(dir, { recursive: true }))
      .map(String)
      .filter((file) => file.endsWith(".map"))
      .toSorted()

  async function dangling(dir: string): Promise<string[]> {
    const found: string[] = []
    for (const file of (await readdir(dir, { recursive: true })).map(String).filter((name) => name.endsWith(".mjs"))) {
      const text = await Bun.file(join(dir, file)).text()
      for (const [, name] of text.matchAll(/\/\/# sourceMappingURL=(\S+)/g))
        if (!(await Bun.file(join(dir, file, "..", name!)).exists())) found.push(`${file} -> ${name}`)
    }
    return found
  }

  test('build.sourcemap "linked" copies the node function with its maps and writes none for the edge bundle', async () => {
    const app = await built(
      `preset: "vercel", build: { sourcemap: "linked" }, routeRules: { "/api/**": { function: { runtime: "edge" } } }`,
    )
    try {
      const written = await mapsOf(join(app.root, ".output/server"))
      expect(written.length).toBeGreaterThan(0)
      const functions = join(app.root, ".vercel/output/functions")
      expect(await mapsOf(join(functions, "__hamur.func"))).toEqual(written)
      expect(await mapsOf(join(app.root, ".output/server-edge"))).toEqual([])
      const holds = async (dir: string) =>
        (
          await Promise.all(
            (await readdir(dir, { recursive: true }))
              .filter((file) => file.endsWith(".mjs"))
              .map((file) => Bun.file(join(dir, file)).text()),
          )
        ).some((text) => text.includes("setSourceMapsEnabled"))
      expect(await holds(join(app.root, ".output/server"))).toBe(true)
      expect(await holds(join(app.root, ".output/server-edge"))).toBe(false)
      const second = (await readdir(functions)).find((name) => /^__hamur-[0-9a-f]{8}\.func$/.test(name))!
      expect(await mapsOf(join(functions, second))).toEqual([])
      for (const dir of [join(app.root, ".output/server"), join(app.root, ".output/server-edge"), functions])
        expect(await dangling(dir), dir).toEqual([])
    } finally {
      await app.cleanup()
    }
  }, 60_000)

  test("an edge rule on the default runtime warns once that its bundle writes no map, and says nothing without maps asked for", async () => {
    const warnings = async (sourcemap: string, runtime = "node") => {
      const records: LogRecord[] = []
      const remove = addBuildLogSink({ write: (record) => void records.push(record) })
      try {
        const app = await built(
          `preset: "vercel", vercel: { runtime: "${runtime}" }${sourcemap}, routeRules: { "/api/**": { function: { runtime: "edge" } } }`,
        )
        await app.cleanup()
      } finally {
        remove()
      }
      return records.map((record) => String(record.msg)).filter((msg) => msg.startsWith("HAMUR_W2124"))
    }
    const [one, ...rest] = await warnings(`, build: { sourcemap: { server: "linked" } }`)
    expect(rest).toEqual([])
    expect(one).toContain(
      'the Edge Function of a routeRules function: { runtime: "edge" } rule deploys no server source maps',
    )
    expect(await warnings("")).toEqual([])
    expect(await warnings(`, build: { sourcemap: { server: "linked" } }`, "edge")).toHaveLength(1)
  }, 120_000)

  test("the bun runtime copies its maps, the edge runtime writes none, and an unset key writes none", async () => {
    for (const [config, copied] of [
      [`vercel: { runtime: "bun" }, build: { sourcemap: { server: "linked" } }`, true],
      [`vercel: { runtime: "edge" }, build: { sourcemap: { server: "linked" } }`, false],
      [`vercel: { runtime: "node" }`, false],
    ] as const) {
      const app = await built(`preset: "vercel", ${config}`)
      try {
        const func = join(app.root, ".vercel/output/functions/__hamur.func")
        expect((await mapsOf(func)).length > 0, config).toBe(copied)
        expect(await dangling(func), config).toEqual([])
      } finally {
        await app.cleanup()
      }
    }
  }, 120_000)

  test("bun- and node-only storage drivers, queues and isr rules are refused with the edge runtime", async () => {
    const refused = async (config: string, message: string) => {
      const created = await createApp(
        {},
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "vercel", ${config} }));`,
      )
      try {
        await expect(build(await createContext({ rootDir: created.root }))).rejects.toThrow(message)
      } finally {
        await created.cleanup()
      }
    }
    await refused(
      `vercel: { runtime: "edge" }, storage: ${JSON.stringify({ data: sqlite({ path: "x" }) })}`,
      'uses the "sqlite" driver, which the "vercel-edge" preset cannot run (it runs on: bun, static)',
    )
    await refused(
      `vercel: { runtime: "edge" }, storage: ${JSON.stringify({ data: fs({ base: "x" }) })}`,
      'uses the "fs" driver, which the "vercel-edge" preset cannot run',
    )
    await refused(
      `routeRules: { "/x/**": { function: { runtime: "edge" } } }, storage: ${JSON.stringify({ data: redis() })}`,
      'uses the "redis" driver, which the "vercel-edge" preset cannot run',
    )
    await refused(
      `vercel: { runtime: "edge" }, devStorage: ${JSON.stringify({ data: memory() })}`,
      "devStorage is not supported with Edge Functions on vercel",
    )
    await refused(
      `vercel: { runtime: "edge" }, routeRules: { "/x": { isr: 60 } }`,
      'Route rules with isr are not supported with vercel.runtime "edge"',
    )
  }, 60_000)
})

describe("lambda-edge", () => {
  test("the bundle imports no node: module and holds no top-level await", async () => {
    const app = await built(`preset: "lambda-edge"`)
    try {
      expect(await nodeImports(join(app.root, ".output/server"))).toEqual([])
      expect(await cjsErrors(join(app.root, ".output/server/index.mjs"))).toEqual([])
    } finally {
      await app.cleanup()
    }
  }, 60_000)

  test("a bun-only or node-only storage driver, devStorage and serverBundles are refused", async () => {
    await expect(built(`preset: "lambda-edge", devStorage: ${JSON.stringify({ data: memory() })}`)).rejects.toThrow(
      'devStorage is not supported with the "lambda-edge" preset',
    )
    await expect(built(`preset: "lambda-edge", build: { serverBundles: { admin: ["/admin/**"] } }`)).rejects.toThrow(
      'build.serverBundles is not supported on the "lambda-edge" preset',
    )
  }, 60_000)
})
