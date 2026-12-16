import { afterEach, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const KEYS = ["VERCEL_SKEW_PROTECTION_ENABLED", "VERCEL_DEPLOYMENT_ID"]
const apps: FakeApp[] = []
const saved = Object.fromEntries(KEYS.map((name) => [name, process.env[name]]))

afterEach(async () => {
  for (const [name, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[name]
    else process.env[name] = value
  }
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

async function snapshot(dir: string): Promise<Record<string, string>> {
  const entries = (await readdir(dir, { recursive: true, withFileTypes: true })).filter(
    (entry) => entry.isFile() && entry.name !== "_version.json",
  )
  const files = await Promise.all(
    entries.map(async (entry) => {
      const file = join(entry.parentPath, entry.name)
      return [
        file.slice(dir.length),
        new Bun.CryptoHasher("sha256").update(await Bun.file(file).bytes()).digest("hex"),
      ] as const
    }),
  )
  return Object.fromEntries(files.toSorted(([a], [b]) => a.localeCompare(b)))
}

async function built(app: FakeApp, env: Record<string, string>) {
  for (const name of KEYS) delete process.env[name]
  Object.assign(process.env, env)
  await build(await createContext({ rootDir: app.root }))
  return join(app.root, ".vercel/output")
}

for (const preset of ["vercel", "vercel-static"]) {
  test(`the ${preset} output without both variables is byte-identical to one built without either`, async () => {
    const app = await createApp(
      { "app/pages/index.ts": `export default () => "<h1>home</h1>";` },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${preset}", routeRules: { "/": { prerender: true } } }));`,
    )
    apps.push(app)
    const plain = await snapshot(await built(app, {}))
    expect(Object.keys(plain).some((file) => file.endsWith("index.html"))).toBe(true)
    expect(await snapshot(await built(app, { VERCEL_DEPLOYMENT_ID: "dpl_test" }))).toEqual(plain)
    expect(await snapshot(await built(app, { VERCEL_SKEW_PROTECTION_ENABLED: "1" }))).toEqual(plain)
    expect(
      await snapshot(await built(app, { VERCEL_SKEW_PROTECTION_ENABLED: "0", VERCEL_DEPLOYMENT_ID: "dpl_test" })),
    ).toEqual(plain)
  }, 120_000)

  test(`the ${preset} build with both variables pins the import map, the entry and the links to the deployment`, async () => {
    const app = await createApp(
      { "app/pages/index.ts": `export default () => "<h1>home</h1>";` },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${preset}", routeRules: { "/": { prerender: true } } }));`,
    )
    apps.push(app)
    const out = await built(app, { VERCEL_SKEW_PROTECTION_ENABLED: "1", VERCEL_DEPLOYMENT_ID: "dpl_test" })
    const html = await Bun.file(join(out, "static/index.html")).text()
    const map = JSON.parse(/<script type="importmap">(.*?)<\/script>/s.exec(html)![1]!) as {
      imports: Record<string, string>
    }
    expect(Object.values(map.imports).length).toBeGreaterThan(0)
    for (const url of Object.values(map.imports)) expect(url).toEndWith("?dpl=dpl_test")
    const entry = /<script type="module" src="([^"]+)"/.exec(html)![1]!
    expect(entry).toEndWith("?dpl=dpl_test")
    for (const [, href] of html.matchAll(/<link rel="(?:modulepreload|stylesheet)" href="([^"]+)"/g))
      expect(href).toEndWith("?dpl=dpl_test")
    expect(html).toContain('"deploymentId":"dpl_test"')
    const files = await readdir(join(out, "static"), { recursive: true })
    expect(files.some((file) => file.includes("?dpl"))).toBe(false)
  }, 120_000)
}
