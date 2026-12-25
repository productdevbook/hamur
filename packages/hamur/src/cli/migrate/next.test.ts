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
    if (row.status === "none")
      expect(`${at}: ${row.hamur} ${row.rewrite === undefined || row.rewrite.kind === "remove"}`).toBe(`${at}: – true`)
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

const TSCONFIG = (paths: Record<string, string[]>, baseUrl = ".") =>
  `// a comment\n${JSON.stringify({ compilerOptions: { baseUrl, paths } })}\n`

test("an @/ import becomes the path relative to the file, and a moved file keeps it right", async () => {
  const { migration, changes } = await plan({
    "tsconfig.json": TSCONFIG({ "@/*": ["./*"] }),
    "lib/db.ts": "export const db = 1;\n",
    "app/shop/page.tsx":
      'import { db } from "@/lib/db";\nexport { db as other } from "@/lib/db";\nconst lazy = () => import("@/lib/db");\nexport default function Shop() {\n  return null;\n}\n',
    "app/shop/actions.ts": 'import { db } from "@/lib/db";\nimport { x } from "@scope/pkg";\n',
  })
  const after = (to: string) => changes.find((change) => change.to === to)!.after
  expect(after("app/pages/shop.tsx")).toBe(
    'import { db } from "../../lib/db";\nexport { db as other } from "../../lib/db";\nconst lazy = () => import("../../lib/db");\nexport default function Shop() {\n  return null;\n}\n',
  )
  expect(after("app/shop/actions.ts")).toBe('import { db } from "../../lib/db";\nimport { x } from "@scope/pkg";\n')
  const uses = migration.uses.filter((use) => use.source === "@")
  expect(uses.map((use) => `${use.path}:${use.lines.join(",")} ${use.status} ${use.rewrite}`)).toEqual([
    "app/shop/actions.ts:1 manual true",
    "app/shop/page.tsx:1 manual true",
  ])
})

test("an @/ import follows the folder of paths, and one with no @/* in paths is left with its reason", async () => {
  const { changes } = await plan({
    "tsconfig.json": TSCONFIG({ "@/*": ["./src/*"] }),
    "src/app/page.tsx": 'import { db } from "@/lib/db";\nexport default function Home() {\n  return null;\n}\n',
  })
  expect(changes.find((change) => change.to === "app/pages/index.tsx")!.after).toStartWith(
    'import { db } from "../../src/lib/db";',
  )
  const left = await plan({
    "tsconfig.json": TSCONFIG({ "~/*": ["./*"], "@/*": ["./a/*", "./b/*"] }),
    "lib/x.ts": 'import { db } from "@/lib/db";\n',
  })
  expect(left.changes).toEqual([])
  expect(left.migration.uses.find((use) => use.source === "@")).toMatchObject({
    rewrite: false,
    note: "`paths` of `tsconfig.json` has no `@/*` that maps to one folder; write the path by hand",
  })
})

test("a redirect to a literal app path is thrown, one to a value that is not a literal is left with its reason", async () => {
  const from = 'import { redirect } from "next/navigation";\n\n'
  const literal = `${from}export function go(id: string) {\n  redirect(\`/sign-up?id=\${id}\`);\n  redirect("/pricing");\n}\n`
  expect((await plan({ "lib/go.ts": literal })).changes.find((change) => change.path === "lib/go.ts")!.after).toBe(
    'import { redirect } from "hamur/app";\n\nexport function go(id: string) {\n  throw redirect(`/sign-up?id=${id}`);\n  throw redirect("/pricing");\n}\n',
  )
  const url = `${from}export function go(session: { url: string }) {\n  redirect(session.url);\n  redirect("/pricing");\n}\n`
  const { migration, changes } = await plan({ "lib/go.ts": url })
  expect(changes).toEqual([])
  expect(migration.uses.find((use) => use.source === "redirect")).toMatchObject({
    rewrite: false,
    note: "a call of `redirect` has a target that is not a literal app path; Hamur's takes an app path, and another origin needs `{ external: true }`",
  })
})

test('"use client" and passHref are removed, passHref beside legacyBehavior stays', async () => {
  const { migration, changes } = await plan({
    "components/nav.tsx": [
      '"use client";',
      "",
      'import Link from "next/link";',
      "",
      "export function Nav() {",
      "  return (",
      "    <nav>",
      '      <Link href="/a" passHref>',
      "        A",
      "      </Link>",
      "      <Link",
      '        href="/b"',
      "        passHref",
      "      >",
      "        B",
      "      </Link>",
      '      <Link href="/c" passHref legacyBehavior>',
      "        <a>C</a>",
      "      </Link>",
      "    </nav>",
      "  );",
      "}",
      "",
    ].join("\n"),
  })
  expect(changes.find((change) => change.path === "components/nav.tsx")!.after).toBe(
    [
      'import { Link } from "@hamur/adapter-react";',
      "",
      "export function Nav() {",
      "  return (",
      "    <nav>",
      '      <Link to="/a">',
      "        A",
      "      </Link>",
      "      <Link",
      '        to="/b"',
      "      >",
      "        B",
      "      </Link>",
      '      <Link to="/c" passHref legacyBehavior>',
      "        <a>C</a>",
      "      </Link>",
      "    </nav>",
      "  );",
      "}",
      "",
    ].join("\n"),
  )
  expect(migration.uses.find((use) => use.source === '"use client"')).toMatchObject({ rewrite: true })
})

test("useActionState and useFormStatus are rows, and the other names of react are not", async () => {
  const { migration, changes } = await plan({
    "components/form.tsx":
      'import { useActionState, useState } from "react";\nimport { useFormStatus } from "react-dom";\nexport const a = [useActionState, useState, useFormStatus];\n',
  })
  expect(migration.uses.map((use) => `${use.source} ${use.status} ${use.rewrite}`)).toEqual([
    "useActionState manual false",
    "useFormStatus manual true",
  ])
  expect(changes.find((change) => change.path === "components/form.tsx")!.after).toBe(
    'import { useActionState, useState } from "react";\nimport { useFormStatus } from "@hamur/adapter-react";\nexport const a = [useActionState, useState, useFormStatus];\n',
  )
})

test("an import the codemod adds is written with the quotes and the semicolon the file uses", async () => {
  const { changes } = await plan({
    "pages/index.tsx":
      "import Link from 'next/link'\nimport { a } from './a'\n\nexport default function Home() {\n  return <Link href='/x'>x</Link>\n}\n",
    "pages/other.tsx":
      'import Link from "next/link";\n\nexport default function Other() {\n  return <Link href="/x">x</Link>;\n}\n',
  })
  const after = (to: string) => changes.find((change) => change.to === to)!.after
  expect(after("app/pages/index.tsx")).toBe(
    "import { a } from '../../pages/a'\nimport { Link } from '@hamur/adapter-react'\n\nexport default function Home() {\n  return <Link to='/x'>x</Link>\n}\n",
  )
  expect(after("app/pages/other.tsx")).toStartWith('import { Link } from "@hamur/adapter-react";\n')
})

const SERVER_SIDE_PAGE = (body: string, extra = "") =>
  `${extra}export const getServerSideProps = async ({ params }) => {\n${body}\n};\n\nexport default function Post({ post }: { post: string }) {\n  return <h1>{post}</h1>;\n}\n`

const paths = (changes: Array<{ to: string }>) => changes.map((change) => change.to).sort()

test("getServerSideProps becomes a handler the page names in reads and shows with useData(reads), with no load file", async () => {
  for (const body of [
    "  return { props: { post: String(params.id) } };",
    '  if (params.id === "0") return { notFound: true };\n  return { props: { post: String(params.id) } };',
    '  if (params.id === "old") return { redirect: { destination: "/posts/1", permanent: true } };\n  return { props: { post: String(params.id) } };',
  ]) {
    const { changes, migration } = await plan({
      "pages/posts/[id].tsx": SERVER_SIDE_PAGE(body, "const data = [];\n\n"),
    })
    expect(migration.uses.find((use) => use.source === "getServerSideProps")?.note).toEndWith(
      "; its body is a handler now, which has an address of its own: check what it answers to a caller that is not the page",
    )
    expect(paths(changes)).toEqual(["app/pages/posts/[id].tsx", "server/index.ts", "server/pages/posts/[id].ts"])
    expect(changes.find((change) => change.to === "app/pages/posts/[id].tsx")!.after).toBe(
      'import { useData, param, read } from "@hamur/adapter-react";\nimport { loadPostsId } from "#server";\n\nexport const reads = { postsId: read(loadPostsId, { params: { id: param("id") } }) };\n\nconst data = [];\n\nexport default function Post() {\n  const { postsId: { post } } = useData(reads);\n  return <h1>{post}</h1>;\n}\n',
    )
    const handler = changes.find((change) => change.to === "server/pages/posts/[id].ts")!.after
    expect(handler).toContain("return { post: String(params.id) };")
    expect(handler).toContain(
      'export const loadPostsId = defineHandler({ method: "GET", handler: getServerSideProps });',
    )
    expect(handler).not.toContain("notFound:")
    expect(handler).not.toContain("redirect:")
  }
})

test("a value the body only spreads goes to the handler with it", async () => {
  const { changes } = await plan({
    "pages/posts/[id].tsx": SERVER_SIDE_PAGE(
      "  const all = { ...defaults, id: params.id };\n  return { props: { post: all.id } };",
      'const defaults = { id: "1" };\n\n',
    ),
  })
  expect(changes.find((change) => change.to === "server/pages/posts/[id].ts")!.after).toContain("const defaults")
})

test("an import the body only spreads goes to the handler with it", async () => {
  const { changes } = await plan({
    "pages/a.tsx": SERVER_SIDE_PAGE(
      "  const all = { ...defaults };\n  return { props: { post: all.id } };",
      'import { defaults } from "../lib/defaults";\n\n',
    ),
    "lib/defaults.ts": 'export const defaults = { id: "1" };\n',
  })
  expect(changes.find((change) => change.to === "server/pages/a.ts")!.after).toContain("import { defaults }")
})

test("the types only the props used go with them, and an exported one stays", async () => {
  const { changes } = await plan({
    "pages/a.tsx":
      'import type { Tag } from "../lib/tag";\n\nexport const getServerSideProps = async () => {\n  return { props: { post: { id: "1", tag: null } } };\n};\n\ntype Post = {\n  id: string;\n  tag: Tag | null;\n};\n\nexport interface Kept {\n  id: string;\n}\n\ninterface Props {\n  post: Post;\n  kept?: Kept;\n}\n\nexport default function A({ post }: Props) {\n  return <h1>{post.id}</h1>;\n}\n',
    "lib/tag.ts": "export type Tag = string;\n",
  })
  expect(changes.find((change) => change.to === "app/pages/a.tsx")!.after).toBe(
    'import { useData, read } from "@hamur/adapter-react";\nimport { loadA } from "#server";\n\nexport const reads = { a: read(loadA) };\n\nexport interface Kept {\n  id: string;\n}\n\nexport default function A() {\n  const { a: { post } } = useData(reads);\n  return <h1>{post.id}</h1>;\n}\n',
  )
})

test("a query key getServerSideProps reads becomes searchParam in the read", async () => {
  const { changes } = await plan({
    "pages/search.tsx":
      "export const getServerSideProps = async ({ query }) => {\n  return { props: { q: query.q ?? null } };\n};\n\nexport default function Search({ q }) {\n  return <p>{q}</p>;\n}\n",
  })
  expect(changes.find((change) => change.to === "app/pages/search.tsx")!.after).toContain(
    'export const reads = { search: read(loadSearch, { query: { q: searchParam("q") } }) };',
  )
})

test("getServerSideProps the page cannot name in reads is left with its reason, and no handler is written", async () => {
  const cases: Array<[path: string, source: string, reason: string]> = [
    [
      "pages/posts/[id].tsx",
      SERVER_SIDE_PAGE("  return { props: { post: String(params.id) } };", "const reads = [];\n\n"),
      "the page has a reads of its own; rename it",
    ],
    ...["const useData = () => 1;\n\n", 'import { useData } from "../../lib/data.ts";\n\n'].map(
      (own): [string, string, string] => [
        "pages/posts/[id].tsx",
        SERVER_SIDE_PAGE("  return { props: { post: String(params.id) } };", own),
        "the page has a `useData` of its own; rename it, or write the handler and the `reads` by hand",
      ],
    ),
    [
      "pages/posts/[id].tsx",
      SERVER_SIDE_PAGE("  return { props: { post: String(params.id) } };", "const read = 1;\n\n"),
      "the page has a read of its own; rename it",
    ],
    [
      "pages/posts/[id].tsx",
      SERVER_SIDE_PAGE("  return { props: { post: String(params.id) } };", "const param = 1;\n\n"),
      "the page has a param of its own; rename it",
    ],
    [
      "pages/docs/[[...slug]].tsx",
      SERVER_SIDE_PAGE("  return { props: { post: String(params.slug) } };"),
      "`[[...slug]]` with no match is an empty list in Hamur, not `undefined`; write the handler and the `reads` of the page by hand",
    ],
    [
      "pages/docs/[[...slug]].tsx",
      SERVER_SIDE_PAGE("  return { props: { post: String(params.slug) } };").replace("{ params }", "{ query: params }"),
      "`[[...slug]]` with no match is an empty list in Hamur, not `undefined`; write the handler and the `reads` of the page by hand",
    ],
    [
      "pages/posts/[id].tsx",
      "export const getServerSideProps = async (ctx) => {\n  const { locale } = ctx;\n  return { props: { post: locale } };\n};\n\nexport default function Post({ post }) {\n  return <h1>{post}</h1>;\n}\n",
      "it uses its argument other than by the names `params` and `query`; write the handler and the `reads` of the page by hand",
    ],
    [
      "pages/search.tsx",
      "export const getServerSideProps = async ({ query }) => {\n  return { props: { q: JSON.stringify(query) } };\n};\n\nexport default function Search({ q }) {\n  return <p>{q}</p>;\n}\n",
      "it uses `query` other than by a key, and a read names each key with `searchParam(key)`; write the handler and the `reads` of the page by hand",
    ],
  ]
  for (const [path, source, reason] of cases) {
    const { changes, migration } = await plan({ [path]: source })
    expect(migration.uses.find((use) => use.source === "getServerSideProps")?.note).toBe(reason)
    expect(paths(changes)).toEqual([`app/${path}`])
    expect(changes[0]!.after).toContain("export const getServerSideProps")
  }
})

test("the report says an async Server Component names a handler in reads, and metadata is useHead", () => {
  const rows = (name: string) => next.rows.filter((row) => row.match.kind === "export" && row.match.name === name)
  for (const name of ["async default", "getServerSideProps"]) {
    const [row] = rows(name)
    expect(row!.hamur).toBe("`reads` in the page")
    expect(row!.note).toContain("`useData(reads)`")
  }
  for (const name of ["metadata", "generateMetadata"]) expect(rows(name)[0]!.hamur).toContain("useHead")
})
