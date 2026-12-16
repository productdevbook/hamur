import { afterEach, expect, test } from "bun:test"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { vercelSource } from "../presets/vercel-output.ts"
import { buildIdOf } from "../runtime/build-id.ts"
import { build } from "./build.ts"
import { createContext } from "./context.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

async function app(
  files: Record<string, string>,
  config = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake" }));`,
): Promise<FakeApp> {
  const created = await createApp({ "app/pages/index.ts": `export default () => "<h1>home</h1>";`, ...files }, config)
  apps.push(created)
  return created
}

const versionOf = async (file: string) => JSON.parse(await readFile(file, "utf8")) as { buildId: string; time: number }

test("a build writes .output/public/_version.json with the build id and the build time in ms, outside the assets folder", async () => {
  const { root } = await app({})
  await build(await createContext({ rootDir: root }))
  const version = await versionOf(join(root, ".output/public/_version.json"))
  const info = (await Bun.file(join(root, ".output/hamur.json")).json()) as { buildTime: string }
  expect(version.buildId).toMatch(/^[0-9a-f]{16}$/)
  expect(version.time).toBe(Date.parse(info.buildTime))
  expect(Object.keys(version)).toEqual(["buildId", "time"])
}, 60_000)

test("the version file carries the build id of the payload", async () => {
  const { root } = await app({})
  await build(await createContext({ rootDir: root }))
  const { buildId } = await versionOf(join(root, ".output/public/_version.json"))
  const manifest = await Bun.file(join(root, ".output/server/manifest.json")).json()
  expect(buildId).toBe(await buildIdOf(manifest))
}, 60_000)

test("the static, netlify and vercel presets write it into their public directory with a no-cache row", async () => {
  const stat = await app(
    {},
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static" }));`,
  )
  await build(await createContext({ rootDir: stat.root }))
  expect((await versionOf(join(stat.root, ".output/public/_version.json"))).buildId).toMatch(/^[0-9a-f]{16}$/)

  const netlify = await app(
    {},
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "netlify", app: { baseURL: "/base/" } }));`,
  )
  await build(await createContext({ rootDir: netlify.root }))
  expect((await versionOf(join(netlify.root, "dist/base/_version.json"))).buildId).toMatch(/^[0-9a-f]{16}$/)
  expect(await readFile(join(netlify.root, "dist/_headers"), "utf8")).toContain(
    "/base/_version.json\n  cache-control: no-cache\n",
  )

  const vercel = await app(
    {},
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "vercel" }));`,
  )
  await build(await createContext({ rootDir: vercel.root }))
  expect((await versionOf(join(vercel.root, ".vercel/output/static/_version.json"))).buildId).toMatch(/^[0-9a-f]{16}$/)
  const config = (await Bun.file(join(vercel.root, ".vercel/output/config.json")).json()) as {
    routes: Array<{ src?: string; headers?: Record<string, string> }>
  }
  expect(
    config.routes.some(
      (route) => route.src === vercelSource("/_version.json") && route.headers?.["cache-control"] === "no-cache",
    ),
  ).toBe(true)
}, 120_000)

test("the rule table revalidates the version file, the app's own rule for the key wins, and hamur dev has none", async () => {
  const { root } = await app({})
  expect((await createContext({ rootDir: root })).routeRules["/_version.json"]).toEqual({
    headers: { "cache-control": "no-cache" },
  })
  const own = await app(
    {},
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", routeRules: { "/_version.json": { headers: { "cache-control": "max-age=60" } } } }));`,
  )
  expect((await createContext({ rootDir: own.root })).routeRules["/_version.json"]).toEqual({
    headers: { "cache-control": "max-age=60" },
  })
  expect((await createContext({ rootDir: root, dev: true })).routeRules["/_version.json"]).toBeUndefined()
})

test("public/_version.json fails the build", async () => {
  const { root } = await app({ "public/_version.json": "{}\n" })
  await expect(build(await createContext({ rootDir: root }))).rejects.toThrow(
    "HAMUR_E1381 public/_version.json is the version file Hamur writes; rename it",
  )
}, 60_000)

test("SOURCE_DATE_EPOCH is the time of the version file, in ms, and the cache file is not written", async () => {
  const before = process.env.SOURCE_DATE_EPOCH
  process.env.SOURCE_DATE_EPOCH = "86400"
  try {
    const { root } = await app({})
    await build(await createContext({ rootDir: root }))
    expect((await versionOf(join(root, ".output/public/_version.json"))).time).toBe(86_400_000)
    expect(await Bun.file(join(root, "node_modules/.cache/hamur/version-times.json")).exists()).toBe(false)
  } finally {
    if (before === undefined) delete process.env.SOURCE_DATE_EPOCH
    else process.env.SOURCE_DATE_EPOCH = before
  }
}, 60_000)
