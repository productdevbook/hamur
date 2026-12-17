import { afterAll, beforeAll, expect, spyOn, test } from "bun:test"
import { cp, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { diagnostic } from "hamur/kit"
import { createContext } from "../../../hamur/src/build/context.ts"
import { linkPackages } from "../../../../tests/utils/app.ts"
import { loadStaticPreset } from "../../../../tests/utils/static-preset.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../../hamur/src/config/use.ts"))
const FIXTURE = join(import.meta.dir, "../../../../tests/fixtures/i18n-types")
const TIMEOUT = 60_000

let dir: string
let count = 0
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "hamur-i18n-static-"))
})
afterAll(() => rm(dir, { recursive: true, force: true }))

async function contextOf(preset: string, i18n: object) {
  const root = join(dir, `t${count++}`)
  await cp(FIXTURE, root, {
    recursive: true,
    filter: (source) => !/(^|\/)(node_modules|generated|types)$|\.test\.ts$/.test(source),
  })
  await writeFile(
    join(root, "hamur.config.ts"),
    `import i18n from "@hamur/i18n"\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", buildDir: "generated", preset: ${JSON.stringify(preset)}, use: [i18n(${JSON.stringify(i18n)})] }))\n`,
  )
  await linkPackages(root)
  return createContext({ rootDir: root })
}

const locales = ["en", { code: "fr", language: "fr-FR" }]
const ROOT_PRERENDERED = diagnostic(
  { code: "HAMUR_W5832", message: 'i18n: "/" is prerendered, so detect.redirect "root" never runs for it' },
  {},
)

test(
  "every static preset, one of your own included, prerenders the root, so the build warns that detect.redirect never runs",
  async () => {
    const own = await loadStaticPreset("own-static-host")
    for (const preset of ["cloudflare-pages-static", "github-pages", own]) {
      const warn = spyOn(console, "warn").mockImplementation(() => {})
      try {
        await contextOf(preset, { locales, defaultLocale: "en", strategy: "prefix_except_default" })
        const lines = warn.mock.calls.map((call) => String(call[0])).filter((line) => line.includes("prerendered"))
        expect([preset, lines]).toEqual([preset, [`[hamur] ${ROOT_PRERENDERED}`]])
      } finally {
        warn.mockRestore()
      }
    }
  },
  TIMEOUT,
)

test(
  "every static preset, one of your own included, refuses a locale domain and a catalog",
  async () => {
    const own = await loadStaticPreset("own-static-host")
    for (const preset of ["cloudflare-pages-static", "zeabur-static", own]) {
      await expect(
        contextOf(preset, {
          locales: [
            { code: "en", domain: "https://example.com" },
            { code: "fr", language: "fr-FR", domain: "https://example.fr" },
          ],
          defaultLocale: "en",
        }),
      ).rejects.toThrow("i18n: locales[].domain needs a server preset")
      await expect(contextOf(preset, { locales, defaultLocale: "en", catalog: "server/catalog.ts" })).rejects.toThrow(
        "i18n.catalog needs a server preset",
      )
    }
  },
  TIMEOUT,
)
