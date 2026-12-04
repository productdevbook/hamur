import { expect, test } from "bun:test"
import { join } from "node:path"
import { next } from "./next.ts"
import type { MigrationRow } from "./types.ts"

const PAGE = "apps/web/content/15.5-migrating-from-next.md"
const page = await Bun.file(join(import.meta.dir, "../../../../..", PAGE)).text()

interface PageRow {
  line: number
  next: string
  hamur: string
  /** In a table whose columns are Next, then Hamur. */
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
        next: cells[0]!,
        hamur: cells[1] ?? "",
        mapping: header[0]!.startsWith("Next") && (header[1] ?? "").startsWith("Hamur"),
      })
  })
  return rows
}

const spans = (cell: string): string[] => [...cell.matchAll(/`([^`]+)`/g)].map((found) => found[1]!)
/** A Next cell that is only names, such as "`cookies()`, `headers()`"; a cell with prose around them describes a case, not the name. */
const ONLY_NAMES = /^`[^`]+`(?:(?:,\s+and\s+|,\s*|\s+and\s+)`[^`]+`)*$/

/** The name a code span of a Next cell stands for: `notFound()` is `notFound`. */
function nameOf(span: string): string {
  const call = /^([\w$.@/-]+)\(([\w$?,.\s]*)\)$/.exec(span)
  return call ? call[1]! : span
}

/** A row's name as the page writes it: a file convention without its `src/` form. */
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
      return match.glob.replace(/^src\//, "")
    case "directive":
      return JSON.stringify(match.name)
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

test(`every row of ${PAGE} that names a Next name of the table agrees with it`, () => {
  const disagreements: string[] = []
  for (const row of pageRows().filter((candidate) => candidate.mapping && ONLY_NAMES.test(candidate.next))) {
    for (const span of spans(row.next)) {
      const name = nameOf(span)
      const named = next.rows.filter((candidate) => nameOfRow(candidate) === name)
      if (named.length && !named.some((candidate) => agrees(candidate, row.hamur, name))) {
        disagreements.push(
          `${PAGE}:${row.line} ${name}: the page says "${row.hamur}", cli/migrate/next.ts says ${[...new Set(named.map((candidate) => `${candidate.status} ${candidate.hamur}`))].join(" or ")}`,
        )
      }
    }
  }
  expect(disagreements).toEqual([])
})

test(`every name of the table is in a table of ${PAGE}`, () => {
  const named = pageRows().flatMap((row) => spans(row.next))
  const missing = [...new Set(next.rows.map(nameOfRow))].filter(
    (name) =>
      !named.some(
        (span) => nameOf(span) === name || (span.startsWith(name) && !/[\w$]/.test(span.charAt(name.length))),
      ),
  )
  expect(missing).toEqual([])
})

test("a row has the fields its status needs", () => {
  for (const row of next.rows) {
    const at = `${row.match.kind} ${nameOfRow(row)}`
    if (row.status !== "same") expect(`${at}: ${typeof row.note}`).toBe(`${at}: string`)
    if (row.status === "none") expect(`${at}: ${row.hamur} ${row.rewrite === undefined}`).toBe(`${at}: – true`)
    if (row.note !== undefined) expect(`${at}: ${row.note.endsWith(".")}`).toBe(`${at}: false`)
    if (row.status === "same") expect(`${at}: ${row.rewrite !== undefined}`).toBe(`${at}: true`)
  }
})
