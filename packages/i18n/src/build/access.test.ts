import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { accessRuleOf } from "hamur/server/internal"
import { createContext } from "../../../hamur/src/build/context.ts"
import { linkPackages } from "../../../../tests/utils/app.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../../hamur/src/config/use.ts"))

const FIXTURE = join(import.meta.dir, "../../../../tests/fixtures/i18n-types")
const page = 'export default function Page(): string {\n  return "<h1>Page</h1>"\n}\n'
let dir: string
let count = 0
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "hamur-i18n-access-"))
})
afterAll(() => rm(dir, { recursive: true, force: true }))

async function guarded(i18n: object, routeRules: object, caseSensitive = true): Promise<(path: string) => boolean> {
  const root = join(dir, `t${count++}`)
  await cp(FIXTURE, root, {
    recursive: true,
    filter: (source) => !/(^|\/)(node_modules|generated|types)$|\.test\.ts$/.test(source),
  })
  await mkdir(join(root, "app/pages/blog"), { recursive: true })
  await mkdir(join(root, "app/pages/[[region]]"), { recursive: true })
  await writeFile(join(root, "app/pages/[[region]]/office.ts"), page)
  await writeFile(join(root, "app/pages/admin.ts"), page)
  await writeFile(join(root, "app/pages/blog/[slug].ts"), page)
  await writeFile(
    join(root, "hamur.config.ts"),
    `import i18n from "@hamur/i18n"\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", app: { caseSensitive: ${caseSensitive} }, buildDir: "generated", use: [i18n(${JSON.stringify(i18n)})], routeRules: ${JSON.stringify(routeRules)} }))\n`,
  )
  await linkPackages(root)
  const hamur = await createContext({ rootDir: root })
  const ruleOf = accessRuleOf(hamur.routeRules, caseSensitive)
  return (path) => ruleOf(path) !== undefined
}

const locales = ["en", { code: "fr", language: "fr-FR" }, { code: "ar", language: "ar-EG" }]
const basicAuth = { username: "admin", password: "a-literal-password" }
const ipRestriction = { deny: ["192.0.2.0/24"] }
const routeRules = { "/admin": { basicAuth }, "/blog/secret": { ipRestriction } }

const files = (route: string) => [route, `${route}/`, `${route}/index.html`, `${route}.html`, `${route}/_payload.json`]

test("an access rule holds at each locale address of its page, with its files", async () => {
  const isGuarded = await guarded(
    {
      locales,
      defaultLocale: "en",
      strategy: "prefix_and_default",
      pages: { admin: { fr: "/gestion" }, "blog-slug": { ar: "/maqalat/:slug" } },
    },
    { ...routeRules, "/ar/admin": { basicAuth: false } },
  )
  for (const route of ["/admin", "/en/admin", "/fr/gestion", "/blog/secret", "/en/blog/secret", "/fr/blog/secret"])
    for (const path of files(route)) expect([path, isGuarded(path)]).toEqual([path, true])
  expect(isGuarded("/ar/maqalat/secret")).toBe(true)
  for (const path of ["/ar/admin", "/en", "/fr/blog/open", "/ar/maqalat/open"])
    expect([path, isGuarded(path)]).toEqual([path, false])
})

test("under prefix, and for the default locale's own path under prefix_except_default", async () => {
  const prefix = await guarded({ locales, defaultLocale: "en", strategy: "prefix" }, routeRules)
  for (const path of ["/en/admin", "/fr/admin/_payload.json", "/ar/blog/secret"]) expect(prefix(path)).toBe(true)
  const moved = await guarded(
    { locales, defaultLocale: "en", pages: { admin: { en: "/administration", fr: "/gestion" } } },
    { "/admin/**": { basicAuth } },
  )
  for (const path of ["/administration", "/administration/index.html", "/fr/gestion", "/ar/admin"])
    expect([path, moved(path)]).toEqual([path, true])
})

test("at every address of a page with an optional param before other segments", async () => {
  const pages = { "region-office": { fr: "/:region?/bureau", ar: "/maktab/:region?" } }
  const one = await guarded({ locales, defaultLocale: "en", pages }, { "/office": { basicAuth } })
  for (const path of ["/office", "/fr/bureau", "/ar/maktab"]) expect([path, one(path)]).toEqual([path, true])
  for (const path of ["/eu/office", "/fr/eu/bureau", "/ar/maktab/eu"]) expect([path, one(path)]).toEqual([path, false])
  const both = await guarded(
    { locales, defaultLocale: "en", pages },
    { "/office": { basicAuth }, "/:region/office": { basicAuth } },
  )
  for (const path of ["/office", "/eu/office", "/fr/bureau", "/fr/eu/bureau", "/ar/maktab", "/ar/maktab/eu"])
    for (const file of files(path)) expect([file, both(file)]).toEqual([file, true])
})

test("with domains, a path from i18n.pages", async () => {
  const isGuarded = await guarded(
    {
      locales: [
        { code: "en", domain: "https://example.com" },
        { code: "fr", language: "fr-FR", domain: "https://example.fr" },
      ],
      defaultLocale: "en",
      pages: { admin: { fr: "/gestion" } },
    },
    routeRules,
  )
  for (const path of files("/gestion")) expect([path, isGuarded(path)]).toEqual([path, true])
})

test("under app.caseSensitive false, from a key in any case and for a path in any case", async () => {
  const isGuarded = await guarded(
    { locales, defaultLocale: "en", pages: { admin: { fr: "/gestion" }, "blog-slug": { ar: "/maqalat/:slug" } } },
    { "/Admin": { basicAuth }, "/Blog/secret": { ipRestriction } },
    false,
  )
  for (const route of ["/admin", "/fr/gestion", "/FR/Gestion", "/ar/admin", "/fr/blog/secret", "/ar/maqalat/secret"])
    for (const path of files(route)) expect([path, isGuarded(path)]).toEqual([path, true])
  for (const path of ["/fr/blog/open", "/ar/maqalat/open"]) expect([path, isGuarded(path)]).toEqual([path, false])
})

test("under app.caseSensitive false a key in any case that sets the rule for a locale's address keeps its own", async () => {
  const isGuarded = await guarded(
    { locales, defaultLocale: "en", pages: { admin: { fr: "/gestion" } } },
    { "/admin": { basicAuth }, "/ar/Admin": { basicAuth: false }, "/fr/Gestion": { basicAuth: false } },
    false,
  )
  expect(isGuarded("/admin")).toBe(true)
  for (const path of ["/ar/admin", "/fr/gestion"]) expect([path, isGuarded(path)]).toEqual([path, false])
})
