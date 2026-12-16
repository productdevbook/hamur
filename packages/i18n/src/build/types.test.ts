import { afterAll, beforeAll, expect, spyOn, test } from "bun:test"
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createContext } from "../../../hamur/src/build/context.ts"
import { linkPackages } from "../../../../tests/utils/app.ts"
import { diagnostic } from "hamur/kit"
import i18nModule from "../module.ts"

const FIXTURE = join(import.meta.dir, "../../../../tests/fixtures/i18n-types")
let dir: string
let count = 0
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "hamur-i18n-types-"))
})
afterAll(() => rm(dir, { recursive: true, force: true }))

async function app(locales: Record<string, string>): Promise<string> {
  const root = join(dir, `t${count++}`)
  await cp(FIXTURE, root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|generated|locales|types)$|\.test\.ts$/.test(source),
  })
  await mkdir(join(root, "locales"))
  for (const [code, text] of Object.entries(locales)) await writeFile(join(root, `locales/${code}.json`), text)
  await linkPackages(root)
  return root
}

async function generate(locales: Record<string, string>): Promise<{ dts: string; warnings: string[] }> {
  const root = await app(locales)
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    await createContext({ rootDir: root })
    const warnings = warn.mock.calls
      .map((call) => String(call[0]))
      .filter((line) => line.includes("i18n:") && !line.includes("no locales/"))
    return { dts: await Bun.file(join(root, "generated/types/i18n.d.ts")).text(), warnings }
  } finally {
    warn.mockRestore()
  }
}

const read = (name: string) => Bun.file(join(FIXTURE, `locales/${name}.json`)).text()
const en = '{ "cart": { "items": "{count, plural, one {#} other {#}}" }, "home": { "title": "T" } }'

test("the fixture's en catalog declares each key with its argument types and the three locales", async () => {
  const { dts, warnings } = await generate({ en: await read("en"), fr: await read("fr"), ar: await read("ar") })
  expect(dts).toContain('"cart.items": { "count": number };')
  expect(dts).toContain('"home.hello": { "name": string | number };')
  expect(dts).toContain('"home.title": {};')
  expect(dts).toContain('"posts.at": { "at": Date | number };')
  expect(dts).toContain('"status.pick": { "s": "open" | "closed" | (string & {}) };')
  for (const code of ["en", "fr", "ar"]) expect(dts).toContain(`"${code}": true;`)
  expect(warnings).toEqual([])
})

test("a key the default has and fr lacks is one warning listing it", async () => {
  const { warnings } = await generate({ en, fr: '{ "home": { "title": "T" } }' })
  expect(warnings).toEqual([
    "[hamur] " +
      diagnostic(
        { code: "HAMUR_W5830", message: "i18n: locales/fr.json lacks 1 key of the default locale: cart.items" },
        {},
      ),
  ])
})

test("a key only fr has is a warning", async () => {
  const { warnings } = await generate({
    en,
    fr: '{ "cart": { "items": "{count, plural, other {#}}" }, "home": { "title": "T" }, "extra": "x" }',
  })
  expect(warnings).toEqual([
    "[hamur] " +
      diagnostic(
        { code: "HAMUR_W5830", message: "i18n: locales/fr.json has 1 key the default locale lacks: extra" },
        {},
      ),
  ])
})

test("an argument fr adds is a build error", async () => {
  await expect(generate({ en, fr: '{ "cart": { "items": "{count, plural, other {#}} {total}" } }' })).rejects.toThrow(
    `locales/fr.json "cart.items": argument "total" is not in the default locale's message`,
  )
})

test("an argument fr retypes is a build error", async () => {
  await expect(generate({ en, fr: '{ "cart": { "items": "{count, date}" } }' })).rejects.toThrow(
    `locales/fr.json "cart.items": argument "count" is date, the default locale's message has number`,
  )
})

test("under prefix with the root redirect, / is a typed path; not under prefix_except_default, without the redirect or with typedPaths false", async () => {
  const i18n = { locales: ["en", "fr"], defaultLocale: "en" }
  const dts = async (overrides: Record<string, unknown>) => {
    const root = await app({ en, fr: en })
    await createContext({ rootDir: root, overrides })
    return Bun.file(join(root, "generated/types/i18n.d.ts")).text()
  }
  const rootPath = `interface HamurRoutePaths {\n    "i18n /": "/";\n  }`
  expect(await dts({ use: [i18nModule({ ...i18n, strategy: "prefix" })] })).toContain(rootPath)
  expect(await dts({ use: [i18nModule(i18n)] })).not.toContain("HamurRoutePaths")
  expect(await dts({ use: [i18nModule({ ...i18n, strategy: "prefix", detect: { redirect: false } })] })).not.toContain(
    "HamurRoutePaths",
  )
  expect(
    await dts({ use: [i18nModule({ ...i18n, strategy: "prefix" })], typescript: { typedPaths: false } }),
  ).not.toContain("HamurRoutePaths")
})
