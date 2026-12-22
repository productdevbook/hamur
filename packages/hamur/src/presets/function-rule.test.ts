import { describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { createApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const RULES = { "/api/export/**": { function: { maxDuration: 300 } } }

async function built(
  preset: string,
  rules: Record<string, unknown>,
  extra = "",
): Promise<{ root: string; warnings: string[]; cleanup(): Promise<void> }> {
  const app = await createApp(
    {
      "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
      "/api/export/all": `export default () => ({ ok: true });`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, routeRules: ${JSON.stringify(rules)}${extra} }));`,
  )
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
  return { root: app.root, warnings, cleanup: app.cleanup }
}

describe("the function route rule on vercel", () => {
  test('"/api/export/**": { function: { maxDuration: 300 } } writes a second .func over vercel.functions and routes to it before the catch-all', async () => {
    const app = await built("vercel", RULES, `, vercel: { functions: { memory: 1024, maxDuration: 30 } }`)
    try {
      const out = join(app.root, ".vercel/output")
      const funcs = (await readdir(join(out, "functions"))).filter((name) => name.endsWith(".func")).toSorted()
      expect(funcs).toHaveLength(2)
      const second = funcs.find((name) => name !== "__hamur.func")!
      expect(second).toMatch(/^__hamur-[0-9a-f]{8}\.func$/)
      const main = await Bun.file(join(out, "functions/__hamur.func/.vc-config.json")).json()
      const config = await Bun.file(join(out, "functions", second, ".vc-config.json")).json()
      expect(main.maxDuration).toBe(30)
      expect(config).toEqual({ ...main, maxDuration: 300 })
      expect(config.memory).toBe(1024)
      expect(await Bun.file(join(out, "functions", second, "index.mjs")).exists()).toBe(true)
      const { routes } = await Bun.file(join(out, "config.json")).json()
      const at = routes.findIndex((route: Record<string, string>) => route.dest === `/${second.replace(".func", "")}`)
      expect(routes[at].src).toBe("^/api/export(?:/(.*))?$")
      expect(new RegExp(routes[at].src).test("/api/export/a/b")).toBe(true)
      expect(new RegExp(routes[at].src).test("/api/export")).toBe(true)
      expect(routes.findIndex((route: Record<string, string>) => route.handle === "filesystem")).toBeLessThan(at)
      expect(at).toBeLessThan(routes.findIndex((route: Record<string, string>) => route.dest === "/__hamur"))
    } finally {
      await app.cleanup()
    }
  }, 60_000)

  test("two rules with one setting share a function, a different setting gets another; the more specific rule routes first", async () => {
    const app = await built("vercel", {
      "/a/**": { function: { memory: 512 } },
      "/b/**": { function: { memory: 512 } },
      "/a/deep/**": { function: { memory: 3008, regions: ["fra1"] } },
    })
    try {
      const out = join(app.root, ".vercel/output")
      expect((await readdir(join(out, "functions"))).filter((name) => name.endsWith(".func"))).toHaveLength(3)
      const { routes } = await Bun.file(join(out, "config.json")).json()
      const sources = routes
        .filter((route: Record<string, string>) => route.dest?.startsWith("/__hamur-"))
        .map((route: Record<string, string>) => route.src)
      expect(sources[0]).toBe("^/a/deep(?:/(.*))?$")
      expect(
        new Set(
          routes
            .filter((route: Record<string, string>) => route.dest?.startsWith("/__hamur-"))
            .map((route: Record<string, string>) => route.dest),
        ).size,
      ).toBe(2)
    } finally {
      await app.cleanup()
    }
  }, 60_000)

  test("vercel.runtime bun keeps its runtime in the second function", async () => {
    const app = await built("vercel", RULES, `, vercel: { runtime: "bun" }`)
    try {
      const out = join(app.root, ".vercel/output/functions")
      const second = (await readdir(out)).find((name) => /^__hamur-[0-9a-f]{8}\.func$/.test(name))!
      expect(await Bun.file(join(out, second, ".vc-config.json")).json()).toMatchObject({
        runtime: "bun1.x",
        bunVersion: "1.x",
        maxDuration: 300,
      })
    } finally {
      await app.cleanup()
    }
  }, 60_000)
})

describe("the function route rule on netlify", () => {
  test("writes hamur-fn-<hash>.mjs with the mapped setting and its paths, and warns that maxDuration is not read", async () => {
    const app = await built("netlify", {
      "/api/export/**": { function: { maxDuration: 300, memory: 2048, regions: ["fra1", "iad1"] } },
    })
    try {
      const dir = join(app.root, ".netlify/v1/functions")
      const file = (await readdir(dir)).find((name) => /^hamur-fn-[0-9a-f]{8}\.mjs$/.test(name))!
      const source = await Bun.file(join(dir, file)).text()
      expect(source).toContain('export { default } from "./server/app/index.mjs";')
      const config = JSON.parse(/export const config = (.*);/.exec(source)![1]!)
      expect(config).toMatchObject({
        nodeVersion: "26",
        memory: 2048,
        region: "fra1",
        path: ["/api/export", "/api/export/*"],
        preferStatic: true,
      })
      expect(config.maxDuration).toBeUndefined()
      expect(app.warnings).toContain(
        "[hamur] " +
          diagnostic(
            "HAMUR_W2072",
            `function.maxDuration is not read on the netlify preset (route rule "/api/export/**")`,
          ),
      )
    } finally {
      await app.cleanup()
    }
  }, 60_000)
})

describe("the function route rule on other presets", () => {
  test("the node build warns once, naming the rule", async () => {
    const app = await built("node", RULES)
    try {
      expect(app.warnings.filter((line) => line.includes("function is ignored"))).toEqual([
        "[hamur] " + diagnostic("HAMUR_W2047", `Route rule "/api/export/**" function is ignored on the node preset`),
      ])
    } finally {
      await app.cleanup()
    }
  }, 60_000)
})
