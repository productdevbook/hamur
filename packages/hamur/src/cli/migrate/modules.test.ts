import { afterAll, describe, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { findFirstPartyModule } from "../modules.ts"
import { astro } from "./astro.ts"
import { planApp, readApp, reportText, writePlan } from "./engine.ts"
import { MODULE_REPLACEMENTS, moduleRows, replacementOf } from "./modules.ts"
import { next } from "./next.ts"
import { nuxt } from "./nuxt.ts"
import { qwikCity } from "./qwik-city.ts"
import { sveltekit } from "./sveltekit.ts"
import type { MigrationSource } from "./types.ts"

const SOURCES: MigrationSource[] = [nuxt, next, sveltekit, astro, qwikCity]

/** What is not in the list, and why: a package that no module does the job of. */
const NOT_LISTED: Record<string, string> = {
  "drizzle-orm": "@hamur/db is SQL with no query builder, and its page shows Drizzle on its connection",
  "drizzle-kit": "@hamur/db is SQL with no query builder, and its page shows Drizzle on its connection",
  "@prisma/client": "@hamur/db takes the app's driver and has no query builder",
  prisma: "@hamur/db takes the app's driver and has no query builder",
  kysely: "@hamur/db takes the app's driver and has no query builder",
  knex: "@hamur/db takes the app's driver and has no query builder",
  pg: "@hamur/db takes the app's driver",
  mysql2: "@hamur/db takes the app's driver",
  "better-sqlite3": "@hamur/db takes the app's driver",
  "@libsql/client": "@hamur/db takes the app's driver",
  sharp: "it processes any image; @hamur/image is the page layer over Bun.Image and makes JPEG, PNG and WebP only",
  "@builder.io/partytown": "the scripts page says why there is no worker strategy",
  zod: "@hamur/content takes any Standard Schema",
  valibot: "@hamur/content takes any Standard Schema",
  "react-helmet": "useHead of the core, not a module",
  "react-helmet-async": "useHead of the core, not a module",
}

const made: string[] = []
afterAll(async () => {
  for (const dir of made) await rm(dir, { recursive: true, force: true })
})

async function tree(files: Record<string, string>): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-modules-"))
  made.push(dir)
  for (const [path, text] of Object.entries(files)) {
    await mkdir(dirname(join(dir, path)), { recursive: true })
    await writeFile(join(dir, path), text)
  }
  return dir
}

const MANIFEST = JSON.stringify(
  { name: "app", dependencies: { next: "15.0.0", "next-intl": "^3.0.0", nodemailer: "^6.9.0" } },
  null,
  2,
)
const MAIL =
  'import nodemailer from "nodemailer"\nimport { getTranslations } from "next-intl/server"\n\nexport { nodemailer, getTranslations }\n'

const moduleUses = (migration: Awaited<ReturnType<typeof readApp>>) =>
  migration.uses
    .filter((use) => ["nodemailer", "next-intl", "@fontsource/*"].includes(use.source))
    .map(
      (use) =>
        `${use.path}:${use.lines.join(",")} ${use.source} ${use.hamur} ${use.status} ${use.rewrite ? "yes" : "no"}`,
    )

describe("the list", () => {
  test("every module is a module of FIRST_PARTY_MODULES", () => {
    for (const entry of MODULE_REPLACEMENTS)
      expect(findFirstPartyModule(entry.module)?.kind, `${entry.package} -> ${entry.module}`).toBe("module")
  })

  test("no package is listed twice, and none is hamur or a package of hamur", () => {
    const names = MODULE_REPLACEMENTS.map((entry) => entry.package)
    expect(names.filter((name, index) => names.indexOf(name) !== index)).toEqual([])
    for (const name of names) expect(name === "hamur" || name.startsWith("@hamur/"), name).toBe(false)
  })

  test("every note is one sentence with no full stop", () => {
    for (const entry of MODULE_REPLACEMENTS) {
      expect(entry.note, entry.package).not.toMatch(/[.!?](\s|$)/)
      expect(entry.note, entry.package).not.toContain("\n")
    }
  })

  test("the pwa note promises the manifest and prompts, and names the setting that precaches", () => {
    const note = replacementOf("vite-plugin-pwa")?.note
    expect(note).toBe(
      '`@hamur/pwa` writes the manifest and the install and update prompts; precaching is `serviceWorker: { generate: "precache" }`',
    )
  })

  test("every bound is the id of a source", () => {
    const ids = SOURCES.map((source) => source.id)
    for (const entry of MODULE_REPLACEMENTS) if (entry.bound !== undefined) expect(ids).toContain(entry.bound)
  })

  test("no source's own dependency row names a listed package", () => {
    for (const source of SOURCES)
      for (const row of source.rows) {
        if (row.match.kind !== "dependency") continue
        expect(replacementOf(row.match.name), `${source.id}: ${row.match.name}`).toBeUndefined()
      }
  })

  test("a package no module does the job of is not listed", () => {
    for (const [name, reason] of Object.entries(NOT_LISTED))
      expect(replacementOf(name), `${name}: ${reason}`).toBeUndefined()
  })

  test("a scope matches the packages under it and no package that only starts with it", () => {
    expect(replacementOf("@fontsource/inter")?.module).toBe("fonts")
    expect(replacementOf("@fontsource-variable/inter")?.module).toBe("fonts")
    expect(replacementOf("@fontsourcex/inter")).toBeUndefined()
    expect(replacementOf("nodemailer")?.module).toBe("mail")
    expect(replacementOf("nodemailer/lib")).toBeUndefined()
  })
})

describe("moduleRows", () => {
  test("a package bound to Next.js says it needs Next.js, in the report of Next.js only", () => {
    const row = moduleRows(next).find((item) => item.match.kind === "dependency" && item.match.name === "next-intl")
    expect(row).toMatchObject({ hamur: "`@hamur/i18n`", status: "manual", match: { below: true } })
    expect(row?.rewrite).toBeUndefined()
    expect(row?.note).toEndWith("; it needs Next.js, so replace it in the part that moves its feature")
    for (const source of SOURCES.filter((item) => item.id !== "next"))
      for (const entry of MODULE_REPLACEMENTS.filter((item) => item.bound === "next"))
        expect(
          moduleRows(source).some((item) => item.match.kind === "dependency" && item.match.name === entry.package),
          `${source.id}: ${entry.package}`,
        ).toBe(false)
  })

  test("a package bound to no source says it runs without the framework of each source", () => {
    for (const source of SOURCES) {
      const row = moduleRows(source).find(
        (item) => item.match.kind === "dependency" && item.match.name === "nodemailer",
      )
      expect(row?.note, source.id).toBe(
        `SMTP is a transport of \`@hamur/mail\`; it runs without ${source.name}, so keep it until the move is done and run hamur module replaces`,
      )
    }
  })

  test("a source's own row for a package wins over the row of the list", async () => {
    const own: MigrationSource = {
      ...next,
      rows: [
        ...next.rows,
        { match: { kind: "dependency", name: "nodemailer" }, hamur: "`mine`", status: "manual", note: "its own row" },
      ],
    }
    const dir = await tree({ "package.json": MANIFEST })
    const uses = (await readApp(dir, own)).uses.filter((use) => use.source === "nodemailer")
    expect(uses.map((use) => [use.hamur, use.note])).toEqual([["`mine`", "its own row"]])
  })
})

describe("the report", () => {
  test("lists a package and each file that imports it, a deep import under its package, with no rewrite", async () => {
    const dir = await tree({ "package.json": MANIFEST, "lib/mail.ts": MAIL })
    expect(moduleUses(await readApp(dir, next))).toEqual([
      "lib/mail.ts:1 nodemailer `@hamur/mail` manual no",
      "lib/mail.ts:2 next-intl `@hamur/i18n` manual no",
      "package.json:5 next-intl `@hamur/i18n` manual no",
      "package.json:6 nodemailer `@hamur/mail` manual no",
    ])
  })

  test("a package of a scope is the row of the scope", async () => {
    const dir = await tree({
      "package.json": JSON.stringify({ dependencies: { next: "15.0.0", "@fontsource/inter": "^5.0.0" } }, null, 2),
      "app/layout.tsx": 'import "@fontsource/inter/400.css"\n\nexport default function Layout() {\n  return null\n}\n',
    })
    const migration = await readApp(dir, next)
    expect(moduleUses(migration)).toEqual([
      "app/layout.tsx:1 @fontsource/* `@hamur/fonts` manual no",
      "package.json:4 @fontsource/* `@hamur/fonts` manual no",
    ])
    expect(reportText(next, migration)).toContain("| `@fontsource/*` | `@hamur/fonts` | manual |")
  })

  test("the rows are counted as manual, and a second run gives the same bytes, with and without --write", async () => {
    const dir = await tree({ "package.json": MANIFEST, "lib/mail.ts": MAIL })
    const first = await planApp(dir, next)
    const text = reportText(next, first.migration)
    expect(text).toContain(
      "| `nodemailer` | `@hamur/mail` | manual | `package.json:6` | no | SMTP is a transport of `@hamur/mail`; it runs without Next.js, so keep it until the move is done and run hamur module replaces |",
    )
    expect(text).toContain(
      "| `next-intl` | `@hamur/i18n` | manual | `lib/mail.ts:2` | no | `@hamur/i18n` routes and translates",
    )
    expect(text).toContain("| `next-intl` | `@hamur/i18n` | manual | `package.json:5` | no |")
    expect(text).toContain("5 uses, 0 same, 5 manual, 0 none")
    expect(reportText(next, (await planApp(dir, next)).migration)).toBe(text)
    await writePlan(dir, first)
    const written = await planApp(dir, next)
    expect(moduleUses(written.migration)).toEqual(moduleUses(first.migration))
    expect(reportText(next, written.migration, true)).toContain(
      "| `nodemailer` | `@hamur/mail` | manual | `package.json:6` | no |",
    )
  })

  test("a package bound to Next.js is no row of the report of Nuxt", async () => {
    const dir = await tree({
      "package.json": JSON.stringify(
        { dependencies: { nuxt: "4.0.0", "next-intl": "^3.0.0", nodemailer: "^6.9.0" } },
        null,
        2,
      ),
      "nuxt.config.ts": "export default defineNuxtConfig({})\n",
    })
    const sources = (await readApp(dir, nuxt)).uses.map((use) => use.source)
    expect(sources).toContain("nodemailer")
    expect(sources).not.toContain("next-intl")
  })
})
