import { afterEach, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { loadConfig } from "../config/load.ts"
import { modeNoindexWarning } from "./site-env.ts"

const roots: string[] = []
afterEach(async () => {
  await Promise.all(roots.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

async function load(config: string, mode?: string) {
  const dir = await mkdtemp(join(tmpdir(), "hamur-site-env-"))
  roots.push(dir)
  await Bun.write(join(dir, "package.json"), JSON.stringify({ dependencies: { "@hamur/adapter-react": "1" } }))
  await Bun.write(
    join(dir, "hamur.config.ts"),
    `import { defineConfig } from ${JSON.stringify(join(import.meta.dir, "../index.ts"))};\nexport default defineConfig(${config.startsWith("{") ? `() => (${config})` : config});`,
  )
  return loadConfig({ rootDir: dir, mode })
}

const WARNING =
  'site.env is "staging" (from --mode), so every page is noindex unless HAMUR_SITE_ENV changes it at run time; set site.env: "production" or HAMUR_SITE_ENV=production for a production deploy'

test("a --mode build with site.url and no site.env warns that every page is noindex", async () => {
  expect(modeNoindexWarning(await load(`{ site: { url: "https://example.com" } }`, "staging"), {})).toBe(WARNING)
})

test("a mode that only selects a preset in the config function still warns", async () => {
  const config = await load(
    `({ mode }) => ({ site: { url: "https://example.com" }, ...(mode === "staging" ? { preset: "node" } : {}) })`,
    "staging",
  )
  expect(config.preset).toBe("node")
  expect(modeNoindexWarning(config, {})).toBe(WARNING)
})

test("an explicit site.env or site.indexable silences the warning, the mode's own name set for that mode included", async () => {
  expect(
    modeNoindexWarning(await load(`{ site: { url: "https://example.com", env: "production" } }`, "staging"), {}),
  ).toBeUndefined()
  expect(
    modeNoindexWarning(await load(`{ site: { url: "https://example.com", env: "staging" } }`, "staging"), {}),
  ).toBeUndefined()
  expect(
    modeNoindexWarning(await load(`{ site: { url: "https://example.com", indexable: false } }`, "staging"), {}),
  ).toBeUndefined()
  expect(
    modeNoindexWarning(
      await load(
        `({ mode }) => ({ site: { url: "https://example.com", ...(mode === "staging" ? { env: "staging" } : {}) } })`,
        "staging",
      ),
      {},
    ),
  ).toBeUndefined()
})

test("no warning without site.url, under the default production mode, or when the build's HAMUR_SITE_ENV sets the env", async () => {
  expect(modeNoindexWarning(await load(`{}`, "staging"), {})).toBeUndefined()
  expect(modeNoindexWarning(await load(`{ site: { url: "https://example.com" } }`), {})).toBeUndefined()
  const staging = await load(`{ site: { url: "https://example.com" } }`, "staging")
  expect(modeNoindexWarning(staging, { HAMUR_SITE_ENV: "production" })).toBeUndefined()
  expect(modeNoindexWarning(staging, { HAMUR_SITE_ENV: "preview" })).toBeUndefined()
})

test("HAMUR_SITE_URL in the build's env counts as site.url", async () => {
  expect(modeNoindexWarning(await load(`{}`, "staging"), { HAMUR_SITE_URL: "https://example.com" })).toBe(WARNING)
})
