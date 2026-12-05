import { afterAll, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { planApp, reportText } from "./engine.ts"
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

const made: string[] = []
afterAll(async () => {
  for (const dir of made) await rm(dir, { recursive: true, force: true })
})

async function plan(files: Record<string, string>) {
  const dir = await mkdtemp(join(tmpdir(), "hamur-migrate-next-app-"))
  made.push(dir)
  for (const [path, text] of Object.entries(files)) await Bun.write(join(dir, path), text)
  return planApp(dir, next)
}
const PAGE_FILE = "export default function Page() {\n  return null;\n}\n"
const moves = async (...paths: string[]) =>
  Object.fromEntries(
    (await plan(Object.fromEntries(paths.map((path) => [path, PAGE_FILE])))).changes.map(({ path, to }) => [path, to]),
  )

test("a page is its folder's index when the folder holds more, and a .js page becomes .jsx", async () => {
  expect(
    await moves(
      "src/app/page.js",
      "src/app/shop/page.tsx",
      "src/app/shop/[id]/page.tsx",
      "src/app/about/page.tsx",
      "src/app/(home)/team/page.tsx",
      "src/app/(home)/start/(now)/page.tsx",
      "src/app/docs/[[...slug]]/page.tsx",
      "src/app/docs/[[...slug]]/not-found.tsx",
      "src/app/index/page.tsx",
    ),
  ).toEqual({
    "src/app/page.js": "app/pages/index.jsx",
    "src/app/shop/page.tsx": "app/pages/shop/index.tsx",
    "src/app/shop/[id]/page.tsx": "app/pages/shop/[id].tsx",
    "src/app/about/page.tsx": "app/pages/about.tsx",
    "src/app/(home)/team/page.tsx": "app/pages/(home)/team.tsx",
    "src/app/(home)/start/(now)/page.tsx": "app/pages/(home)/start/(now)/index.tsx",
    "src/app/docs/[[...slug]]/page.tsx": "app/pages/docs/[[...slug]]/index.tsx",
    "src/app/docs/[[...slug]]/not-found.tsx": "app/pages/docs/[[...slug]]/_not-found.tsx",
    "src/app/index/page.tsx": "app/pages/index/index.tsx",
  })
})

test("a page of pages/ beside a folder of pages is the folder's index, and a .js page becomes .jsx", async () => {
  expect(
    await moves(
      "pages/index.js",
      "pages/blog.tsx",
      "pages/blog/[slug].tsx",
      "pages/blog/archive/index.tsx",
      "pages/about.js",
      "pages/docs/index.tsx",
      "pages/docs/[...path].tsx",
      "pages/shop.tsx",
      "pages/shop/[[...slug]].js",
      "pages/404.js",
      "pages/api/hello.js",
      "src/pages/team.tsx",
      "src/pages/team/[id].tsx",
    ),
  ).toEqual({
    "pages/index.js": "app/pages/index.jsx",
    "pages/blog.tsx": "app/pages/blog/index.tsx",
    "pages/blog/[slug].tsx": "app/pages/blog/[slug].tsx",
    "pages/blog/archive/index.tsx": "app/pages/blog/archive/index.tsx",
    "pages/about.js": "app/pages/about.jsx",
    "pages/docs/index.tsx": "app/pages/docs/index.tsx",
    "pages/docs/[...path].tsx": "app/pages/docs/[...path].tsx",
    "pages/shop.tsx": "app/pages/shop/index.tsx",
    "pages/shop/[[...slug]].js": "app/pages/shop/[[...slug]].jsx",
    "pages/404.js": "app/pages/_not-found.jsx",
    "pages/api/hello.js": "server/api/hello.js",
    "src/pages/team.tsx": "app/pages/team/index.tsx",
    "src/pages/team/[id].tsx": "app/pages/team/[id].tsx",
  })
})

test("a slot, a private folder, a param Hamur cannot name and a file of app/pages/ stay", async () => {
  expect(
    await moves(
      "app/photos/@modal/(.)photo/page.tsx",
      "app/_parts/page.tsx",
      "app/posts/[post-id]/page.tsx",
      "app/blog/page.test.tsx",
      "app/pages/index.tsx",
      "app/pages/auth/error.tsx",
      "app/error.tsx",
    ),
  ).toEqual({})
})

const rewritten = async (text: string) => (await plan({ "lib/a.tsx": text })).changes[0]?.after ?? text

test("redirect is thrown where it was called, and stays Next's where throw cannot stand", async () => {
  const from = 'import { redirect } from "next/navigation";\n\n'
  const to = 'import { redirect } from "hamur/app";\n\n'
  const cases: Array<[string, string]> = [
    ['if (!user) redirect("/login");', 'if (!user) throw redirect("/login");'],
    ['if (a) b();\n  else redirect("/b")', 'if (a) b();\n  else throw redirect("/b")'],
    ['const a = b\n  redirect("/c")', 'const a = b\n  throw redirect("/c")'],
    ['return redirect("/d");', 'throw redirect("/d");'],
  ]
  for (const [before, after] of cases)
    expect(await rewritten(`${from}export function go() {\n  ${before}\n}\n`)).toBe(
      `${to}export function go() {\n  ${after}\n}\n`,
    )
  for (const kept of [
    'export const go = () => redirect("/a");\n',
    'export const go = () => user ?? redirect("/a");\n',
    'export const Go = () => <p>{redirect("/a")}</p>;\n',
    'export function go() {\n  redirect("/a", "push");\n}\n',
    "export const go = { redirect };\n",
  ])
    expect(await rewritten(from + kept)).toBe(from + kept)
})

test("only the default import of next/link is Link", async () => {
  expect(await rewritten('import Link, { useLinkStatus, type LinkProps } from "next/link";\n')).toBe(
    'import { type LinkProps } from "next/link";\nimport { Link, useLinkStatus } from "@hamur/adapter-react";\n',
  )
})

test("relative imports of a moved file, and of the files that import it, name the same files", async () => {
  const { changes } = await plan({
    "app/shop/page.tsx":
      'import styles from "./page.module.css";\nexport { list } from "../../lib/list";\nconst lazy = () => import("./lazy");\nconst text = \'from "./lazy"\';\nexport default function Shop() {\n  return null;\n}\n',
    "app/shop/lazy.ts": 'import type Shop from "./page";\n',
  })
  expect(Object.fromEntries(changes.map(({ to, after }) => [to, after]))).toEqual({
    "app/pages/shop.tsx":
      'import styles from "../shop/page.module.css";\nexport { list } from "../../lib/list";\nconst lazy = () => import("../shop/lazy");\nconst text = \'from "./lazy"\';\nexport default function Shop() {\n  return null;\n}\n',
    "app/shop/lazy.ts": 'import type Shop from "../pages/shop";\n',
  })
})

test("the written report names the new place of what is left in a moved file", async () => {
  const { migration } = await plan({
    "app/shop/page.tsx":
      'import Link from "next/link";\nimport { useRouter } from "next/navigation";\nimport { a } from "a";\n\nexport const metadata = { title: "Shop" };\n',
  })
  const row = (written: boolean) =>
    reportText(next, migration, written)
      .split("\n")
      .find((line) => line.startsWith("| `metadata`"))
  expect(row(false)).toContain("`app/shop/page.tsx:5`")
  expect(row(true)).toContain("`app/pages/shop.tsx:4`")
})
