import { expect, test } from "bun:test"
import { join } from "node:path"
import { nuxt, routeOf } from "./nuxt.ts"
import type { MigrationRow } from "./types.ts"

const PAGE = "apps/web/content/15.1-migrating-from-nuxt.md"
const page = await Bun.file(join(import.meta.dir, "../../../../..", PAGE)).text()

interface PageRow {
  line: number
  nuxt: string
  hamur: string
  /** In a table whose columns are Nuxt, then Hamur. */
  mapping: boolean
}

function pageRows(): PageRow[] {
  const rows: PageRow[] = []
  let header: string[] | undefined
  page.split("\n").forEach((text, index) => {
    if (!text.startsWith("|")) {
      header = undefined
      return
    }
    const cells = text
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split(/(?<!\\)\|/)
      .map((cell) => cell.trim())
    if (!header) header = cells
    else if (!/^:?-+:?$/.test(cells[0]!))
      rows.push({
        line: index + 1,
        nuxt: cells[0]!,
        hamur: cells[1] ?? "",
        mapping: header[0]!.startsWith("Nuxt") && (header[1] ?? "").startsWith("Hamur"),
      })
  })
  return rows
}

const spans = (cell: string): string[] => [...cell.matchAll(/`([^`]+)`/g)].map((found) => found[1]!)
/** A Nuxt cell that is only names, such as "`useError`, `showError` and `clearError`"; a cell with prose around them describes a case, not the name. */
const ONLY_NAMES = /^`[^`]+`(?:(?:,\s+and\s+|,\s*|\s+and\s+)`[^`]+`)*$/

/** The name a code span of a Nuxt cell stands for: `<NuxtLink to>` is `<NuxtLink>`, `useState(key, init)` is `useState`. */
function nameOf(span: string): string {
  const element = /^<([\w-]+)[\s>]/.exec(span)
  if (element) return `<${element[1]}>`
  const call = /^([\w$.@/-]+)\(([\w$?,.\s]*)\)$/.exec(span)
  return call ? call[1]! : span
}

function nameOfRow(row: MigrationRow): string {
  const { match } = row
  switch (match.kind) {
    case "import":
      return match.name ?? match.from
    case "element":
      return `<${match.name}>`
    case "config":
      return match.key
    case "file":
      return match.glob.replace(/\*\*$/, "")
    default:
      return match.name
  }
}

/** The page's Hamur cell agrees with the row: both say none, or the page names the row's Hamur name (or says "the same" for a name kept). */
function agrees(row: MigrationRow, hamur: string, name: string): boolean {
  const none = /^none\b/i.test(hamur)
  if (row.status === "none" || none) return row.status === "none" && none
  const target = /`([^`]+)`/.exec(row.hamur)?.[1] ?? row.hamur
  return hamur.includes(target) || (target === name && /^(?:the )?same\b/i.test(hamur))
}

test(`every row of ${PAGE} that names a Nuxt name of the table agrees with it`, () => {
  const disagreements: string[] = []
  for (const row of pageRows().filter((candidate) => candidate.mapping && ONLY_NAMES.test(candidate.nuxt))) {
    for (const span of spans(row.nuxt)) {
      const name = nameOf(span)
      const named = nuxt.rows.filter((candidate) => nameOfRow(candidate) === name)
      if (named.length && !named.some((candidate) => agrees(candidate, row.hamur, name))) {
        disagreements.push(
          `${PAGE}:${row.line} ${name}: the page says "${row.hamur}", cli/migrate/nuxt.ts says ${[...new Set(named.map((candidate) => `${candidate.status} ${candidate.hamur}`))].join(" or ")}`,
        )
      }
    }
  }
  expect(disagreements).toEqual([])
})

test(`every name of the table is in a table of ${PAGE}`, () => {
  const named = pageRows().flatMap((row) => spans(row.nuxt))
  const missing = [...new Set(nuxt.rows.map(nameOfRow))].filter(
    (name) =>
      !named.some(
        (span) => nameOf(span) === name || (span.startsWith(name) && !/[\w$]/.test(span.charAt(name.length))),
      ),
  )
  expect(missing).toEqual([])
})

test("a row has the fields its status needs", () => {
  for (const row of nuxt.rows) {
    const at = `${row.match.kind} ${nameOfRow(row)}`
    if (row.status !== "same") expect(`${at}: ${typeof row.note}`).toBe(`${at}: string`)
    if (row.status === "none")
      expect(`${at}: ${row.hamur} ${row.rewrite === undefined || row.rewrite.kind === "remove"}`).toBe(`${at}: – true`)
    if (row.note !== undefined) expect(`${at}: ${row.note.endsWith(".")}`).toBe(`${at}: false`)
  }
})

test("extends is manual, since a remote Nuxt layer becomes a dependency, and the key is not rewritten", () => {
  const row = nuxt.rows.find((candidate) => candidate.match.kind === "config" && candidate.match.key === "extends")!
  expect([row.status, row.rewrite]).toEqual(["manual", undefined])
  expect(row.note).toContain("bun add github:owner/repo")
})

test("css and plugins are manual, pointing at app imports, and the keys are not rewritten", () => {
  const row = (key: string) =>
    nuxt.rows.find((candidate) => candidate.match.kind === "config" && candidate.match.key === key)!
  expect([row("css").status, row("css").hamur, row("css").rewrite]).toEqual(["manual", "`app/app.vue`", undefined])
  expect([row("plugins").status, row("plugins").hamur, row("plugins").rewrite]).toEqual([
    "manual",
    "`app/plugins/`",
    undefined,
  ])
})

test("the config keys that Hamur has too are not removed", () => {
  for (const key of ["dir.pages", "dir.layouts", "dir.middleware", "logLevel", "debug"]) {
    const row = nuxt.rows.find((entry) => entry.match.kind === "config" && entry.match.key === key)
    expect([key, row?.status, row?.rewrite?.kind === "remove"]).toEqual([
      key,
      key.startsWith("dir.") ? "same" : "manual",
      false,
    ])
  }
})

test("routeOf reads a Nitro route file's path, method and handler name", () => {
  expect(
    [
      "server/api/users/[id].get.ts",
      "server/api/index.post.ts",
      "server/routes/feed.xml.ts",
      "server/routes/files/[...path].ts",
      "server/routes/[[slug]].ts",
    ].map(routeOf),
  ).toEqual([
    { route: "/api/users/:id", method: "GET", name: "getApiUsersId" },
    { route: "/api", method: "POST", name: "postApi" },
    { route: "/feed.xml", method: "*", name: "feedXml" },
    { route: "/files/**:path", method: "*", name: "filesPath" },
    undefined,
  ])
})
