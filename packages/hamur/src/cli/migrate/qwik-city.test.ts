import { afterAll, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { run } from "../index.ts"
import { planApp } from "./engine.ts"
import { qwikCity } from "./qwik-city.ts"
import type { MigrationRow } from "./types.ts"

const ROOT = join(import.meta.dir, "../../../../..")
const PAGE = "apps/web/content/15.93-migrating-from-qwik-city.md"
const page = await Bun.file(join(ROOT, PAGE)).text()
const made: string[] = []

afterAll(async () => {
  for (const dir of made) await rm(dir, { recursive: true, force: true })
})

const MANIFEST = '{ "dependencies": { "@qwik.dev/core": "2.0.0-rc.6", "@qwik.dev/router": "2.0.0-rc.6" } }\n'

async function tree(files: Record<string, string>): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-migrate-qwik-"))
  made.push(dir)
  for (const [path, text] of Object.entries({ "package.json": MANIFEST, ...files })) {
    await mkdir(dirname(join(dir, path)), { recursive: true })
    await writeFile(join(dir, path), text)
  }
  return dir
}

async function files(dir: string): Promise<Record<string, string>> {
  const found: Record<string, string> = {}
  for (const path of await readdir(dir, { recursive: true, withFileTypes: true })) {
    if (!path.isFile()) continue
    const full = join(path.parentPath, path.name)
    found[
      full
        .slice(dir.length + 1)
        .split("\\")
        .join("/")
    ] = await readFile(full, "utf8")
  }
  return found
}

const spans = (cell: string): string[] => [...cell.matchAll(/`([^`]+)`/g)].map((found) => found[1]!)
const ONLY_NAMES = /^`[^`]+`(?:(?:,\s+and\s+|,\s*|\s+and\s+)`[^`]+`)*$/

interface PageRow {
  line: number
  qwik: string
  hamur: string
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
    else if (!/^:?-+:?$/.test(cells[0]!) && header[0]!.startsWith("Qwik Router"))
      rows.push({ line: index + 1, qwik: cells[0]!, hamur: cells[1] ?? "" })
  })
  return rows
}

function nameOfRow(row: MigrationRow): string {
  const { match } = row
  switch (match.kind) {
    case "import":
      return match.name ?? match.from
    case "config":
      return match.key
    case "file":
      return match.glob
    case "query":
      return `?${match.name}`
    default:
      return match.name
  }
}

test(`every name of the table is in a table of ${PAGE}`, () => {
  const named = pageRows().flatMap((row) => spans(row.qwik))
  const missing = [...new Set(qwikCity.rows.map(nameOfRow))].filter((name) => !named.includes(name))
  expect(missing).toEqual([])
})

test(`every row of ${PAGE} that is only names agrees with the table`, () => {
  const disagreements: string[] = []
  for (const row of pageRows().filter((candidate) => ONLY_NAMES.test(candidate.qwik.replace(/\s+and\s+/g, ", ")))) {
    for (const name of spans(row.qwik)) {
      const named = qwikCity.rows.filter((candidate) => nameOfRow(candidate) === name)
      for (const entry of named) {
        const none = /^none\b/i.test(row.hamur)
        const target = (/`([^`]+)`/.exec(entry.hamur)?.[1] ?? entry.hamur)
          .replace("{ext}", "tsx")
          .replace("{unnumbered}", "entry.*")
        const agree = entry.hamur === "–" ? none || entry.status === "same" : row.hamur.includes(target)
        if (!agree && !(entry.status === "none" && none))
          disagreements.push(`${PAGE}:${row.line} ${name}: the page says "${row.hamur}", the table says ${entry.hamur}`)
      }
    }
  }
  expect(disagreements).toEqual([])
})

test("a row has the fields its status needs", () => {
  for (const row of qwikCity.rows) {
    const at = `${row.match.kind} ${nameOfRow(row)}`
    if (row.status !== "same") expect(`${at}: ${typeof row.note}`).toBe(`${at}: string`)
    if (row.status === "none") expect(`${at}: ${row.hamur} ${row.rewrite === undefined}`).toBe(`${at}: – true`)
    if (row.note !== undefined) expect(`${at}: ${row.note.endsWith(".")}`).toBe(`${at}: false`)
  }
})

test("--write on migrate-qwik-city-in gives migrate-qwik-city-out byte for byte", async () => {
  const dir = await tree({})
  await rm(dir, { recursive: true })
  await cp(join(ROOT, "tests/fixtures/migrate-qwik-city-in"), dir, { recursive: true })
  const out: string[] = []
  const err: string[] = []
  const code = await run(["migrate", "qwik-city", dir, "--write"], {
    out: (line) => out.push(line),
    err: (line) => err.push(line),
  })
  expect([code, err]).toEqual([0, []])
  expect(out[0]).toMatch(/^hamur migrate qwik-city: \d+ uses in 20 files: \d+ same, \d+ manual, \d+ none$/)
  expect(out[1]).toMatch(/^Rewrote 13 files, moved 13, deleted 1; \d+ uses are left to do \(hamur-migration\.md\)$/)
  const written = await files(dir)
  expect(written["hamur-migration.md"]).toContain("| done |")
  delete written["hamur-migration.md"]
  expect(written).toEqual(await files(join(ROOT, "tests/fixtures/migrate-qwik-city-out")))
})

test("a route moves under app/pages with its folders, a layout becomes the default layout or the folder's parent page, and the files beside a route follow", async () => {
  const dir = await tree({
    "src/routes/index.tsx": "",
    "src/routes/docs/[...rest]/index.tsx": "",
    "src/routes/(app)/dash/index.jsx": "",
    "src/routes/layout.tsx": "",
    "src/routes/docs/layout.tsx": "",
    "src/routes/docs/helpers.ts": "",
    "src/routes/docs/menu.md": "",
    "src/routes/menu.md": "",
    "src/components/button.tsx": "",
  })
  const { changes } = await planApp(dir, qwikCity)
  expect(Object.fromEntries(changes.map((change) => [change.path, change.to]))).toEqual({
    "app/utils/menu.ts": "app/utils/menu.ts",
    "src/components/button.tsx": "app/components/button.tsx",
    "src/routes/(app)/dash/index.jsx": "app/pages/(app)/dash/index.jsx",
    "src/routes/docs/[...rest]/index.tsx": "app/pages/docs/[...rest]/index.tsx",
    "src/routes/docs/helpers.ts": "app/pages/docs/helpers.ts",
    "src/routes/docs/layout.tsx": "app/pages/docs.tsx",
    "src/routes/docs/menu.md": "app/content/menus/docs.md",
    "src/routes/index.tsx": "app/pages/index.tsx",
    "src/routes/layout.tsx": "app/layouts/default.tsx",
    "src/routes/menu.md": "app/content/menus/index.md",
  })
})

test("a menu.md writes app/utils/menu.ts once, with the text of the sample, and an app that has the file keeps it", async () => {
  const sample = await Bun.file(join(ROOT, "apps/web/samples/qwik-city/menu.ts")).text()
  const dir = await tree({ "src/routes/menu.md": "# A\n", "src/routes/docs/menu.md": "# B\n" })
  const { changes } = await planApp(dir, qwikCity)
  expect(changes.filter((change) => change.path === "app/utils/menu.ts").map((change) => change.after)).toEqual([
    sample,
  ])
  const taken = await tree({ "src/routes/menu.md": "# A\n", "app/utils/menu.ts": "export const mine = 1\n" })
  const kept = await planApp(taken, qwikCity)
  expect(kept.changes.filter((change) => change.path === "app/utils/menu.ts")).toEqual([])
  expect(kept.migration.uses.find((use) => use.path === "src/routes/menu.md")?.note).toBe(
    "app/utils/menu.ts already exists; move it by hand",
  )
  const none = await planApp(await tree({ "src/routes/index.tsx": "" }), qwikCity)
  expect(none.changes.some((change) => change.path === "app/utils/menu.ts")).toBe(false)
})

test("a named layout, a page that names its layout, a plugin and the root component are reported and not moved", async () => {
  const dir = await tree({
    "src/routes/layout-blog.tsx": "",
    "src/routes/blog/index@print.tsx": "",
    "src/routes/plugin@auth.ts": "export const onRequest = async ({ next }) => {\n  await next();\n};\n",
    "src/root.tsx": "",
  })
  const { changes, migration } = await planApp(dir, qwikCity)
  expect(changes).toEqual([])
  expect(migration.uses.map((use) => `${use.path}: ${use.source} ${use.status}`)).toEqual([
    "package.json: @qwik.dev/router same",
    "src/root.tsx: src/root.tsx manual",
    "src/routes/blog/index@print.tsx: src/routes/**/index@*.{tsx,jsx} manual",
    "src/routes/layout-blog.tsx: src/routes/layout-*.{tsx,jsx} manual",
    "src/routes/plugin@auth.ts: src/routes/plugin*.{ts,tsx,js} manual",
  ])
})

test("an index.md moves as it is, and becomes index.mdx when it holds an import line or a JSX tag outside code", async () => {
  const dir = await tree({
    "src/routes/plain/index.md": "# Plain\n\n```\nimport x from 'y'\n<Tag />\n```\n\nSome `<code>` text.\n",
    "src/routes/imports/index.md": "import { A } from '~/a'\n\n# Imports\n",
    "src/routes/tags/index.md": "# Tags\n\n<Note>hi</Note>\n",
  })
  const { changes } = await planApp(dir, qwikCity)
  expect(Object.fromEntries(changes.map((change) => [change.path, change.to]))).toEqual({
    "package.json": "package.json",
    "src/routes/imports/index.md": "app/pages/imports/index.mdx",
    "src/routes/plain/index.md": "app/pages/plain/index.md",
    "src/routes/tags/index.md": "app/pages/tags/index.mdx",
  })
  expect(changes.find((change) => change.to === "app/pages/imports/index.mdx")?.after).toBe(
    "import { A } from '#app/a'\n\n# Imports\n",
  )
})

test("~/ imports become #app/ in code and MDX, quotes kept, an import in a fence is not read, and the manifest gets the imports entry", async () => {
  const dir = await tree({
    "src/routes/docs/index.mdx":
      "import { A } from '~/components/a'\nimport { B } from './b'\n\n```ts\nimport { C } from '~/c'\n```\n\n<A />\n",
    "src/routes/docs/b.ts": "",
    "src/lib/util.ts": 'export * from "~/lib/other";\nexport const load = () => import("~/lib/lazy");\n',
  })
  const { changes } = await planApp(dir, qwikCity)
  const after = Object.fromEntries(changes.map((change) => [change.to, change.after]))
  expect(after["app/pages/docs/index.mdx"]).toBe(
    "import { A } from '#app/components/a'\nimport { B } from './b'\n\n```ts\nimport { C } from '~/c'\n```\n\n<A />\n",
  )
  expect(after["app/lib/util.ts"]).toBe(
    'export * from "#app/lib/other";\nexport const load = () => import("#app/lib/lazy");\n',
  )
  expect(JSON.parse(after["package.json"]!).imports).toEqual({ "#app/*": "./app/*" })
})

test("the file that mdx.providerImportSource names moves to app/mdx-components, with the extension it has", async () => {
  const dir = await tree({
    "vite.config.ts": 'export default { plugins: [qwikRouter({ mdx: { providerImportSource: "~/ui/provider" } })] };\n',
    "src/ui/provider.tsx": "export const useMDXComponents = () => ({});\n",
    "src/ui/other.tsx": "",
  })
  const { changes } = await planApp(dir, qwikCity)
  expect(Object.fromEntries(changes.map((change) => [change.path, change.to]))).toEqual({
    "src/ui/other.tsx": "app/ui/other.tsx",
    "src/ui/provider.tsx": "app/mdx-components.tsx",
  })
})

test("<Slot /> of a layout is <Outlet />, a named Slot and the Slot of a component stay, and href of a Link is to even after a closing tag on its line", async () => {
  const dir = await tree({
    "src/routes/layout.tsx":
      'import { component$, Slot } from "@qwik.dev/core";\nimport { Link } from "@qwik.dev/router";\n\nexport default component$(() => (\n  <div>\n    <p><b>a</b></p><Link href="/a">A</Link> <Link href="/b" prefetch>B</Link>\n    <Slot />\n    <Slot name="aside" />\n  </div>\n));\n',
    "src/routes/solo/layout.tsx":
      'import { component$, Slot } from "@qwik.dev/core";\n\nexport default component$(() => <Slot />);\n',
    "src/components/card.tsx":
      'import { component$, Slot } from "@qwik.dev/core";\n\nexport const Card = component$(() => <Slot />);\n',
  })
  const { changes, migration } = await planApp(dir, qwikCity)
  const after = Object.fromEntries(changes.map((change) => [change.to, change.after]))
  expect(after["app/layouts/default.tsx"]).toBe(
    'import { component$, Slot } from "@qwik.dev/core";\nimport { Link, Outlet } from "@hamur/adapter-qwik";\n\nexport default component$(() => (\n  <div>\n    <p><b>a</b></p><Link to="/a">A</Link> <Link to="/b" prefetch>B</Link>\n    <Outlet />\n    <Slot name="aside" />\n  </div>\n));\n',
  )
  expect(after["app/pages/solo.tsx"]).toBe(
    'import { component$ } from "@qwik.dev/core";\nimport { Outlet } from "@hamur/adapter-qwik";\n\nexport default component$(() => <Outlet />);\n',
  )
  expect(after["app/components/card.tsx"]).toBe(
    'import { component$, Slot } from "@qwik.dev/core";\n\nexport const Card = component$(() => <Slot />);\n',
  )
  expect(migration.uses.find((use) => use.path === "src/components/card.tsx" && use.source === "Slot")?.note).toBe(
    "`Slot` projects the children of a component; a component of Hamur keeps it",
  )
})

test("a routeLoader$ becomes a GET handler, its reads and useData(reads), and a loader that reads more than params is left with its reason", async () => {
  const dir = await tree({
    "src/lib/db.ts": "export const find = (id: string) => ({ id });\n",
    "src/routes/item/[id]/index.tsx":
      'import { component$ } from "@qwik.dev/core";\nimport { routeLoader$ } from "@qwik.dev/router";\nimport { find } from "~/lib/db";\n\nexport const useItem = routeLoader$(async ({ params }) => {\n  return find(params.id);\n});\n\nexport default component$(() => {\n  const item = useItem();\n  return <p>{item.value.id}</p>;\n});\n',
    "src/routes/cookie/index.tsx":
      'import { routeLoader$ } from "@qwik.dev/router";\n\nexport const useCookie = routeLoader$(({ cookie }) => {\n  return cookie.get("a");\n});\n',
    "src/routes/two/index.tsx":
      'import { routeLoader$ } from "@qwik.dev/router";\n\nexport const useA = routeLoader$(() => 1);\nexport const useB = routeLoader$(() => 2);\n',
    "src/routes/layout.tsx":
      'import { routeLoader$ } from "@qwik.dev/router";\n\nexport const useL = routeLoader$(() => 1);\n',
  })
  const { changes, migration } = await planApp(dir, qwikCity)
  const after = Object.fromEntries(changes.map((change) => [change.to, change.after]))
  expect(after["server/pages/item/[id]/index.ts"]).toBe(
    'import { defineHandler } from "hamur/server";\nimport { find } from "#app/lib/db";\n\nconst useItem = async ({ params }) => {\n  return find(params.id);\n};\n\nexport const loadItemId = defineHandler({ method: "GET", handler: useItem });\n',
  )
  expect(Object.keys(after).filter((path) => path.endsWith(".load.ts"))).toEqual([])
  expect(after["app/pages/item/[id]/index.tsx"]).toBe(
    'import { component$, useComputed$ } from "@qwik.dev/core";\nimport { useData, param, read } from "@hamur/adapter-qwik";\nimport { loadItemId } from "#server";\n\nexport const reads = { itemId: read(loadItemId, { params: { id: param("id") } }) };\n\nexport default component$(() => {\n  const loaded = useData(reads)\n  const item = useComputed$(() => loaded.value.itemId);\n  return <p>{item.value.id}</p>;\n});\n',
  )
  const notes = migration.uses
    .filter((use) => use.source === "routeLoader$")
    .map((use) => `${use.path}: ${use.note ?? "–"}`)
  expect(notes).toEqual([
    "src/routes/cookie/index.tsx: reads `cookie` of the event; read the request from `event` in a handler by hand",
    "src/routes/item/[id]/index.tsx: its body is a handler now, which has an address of its own: check what it answers to a caller that is not the page",
    "src/routes/layout.tsx: a loader of a layout or of another file; write a `GET` handler and name it in the `reads` of the layout or of each page by hand",
    "src/routes/two/index.tsx: more than one `routeLoader$` in the file; move each to a handler by hand",
  ])
})

const LOADER_PAGE = (own: string, body = "  const a = useA();\n  return <p>{a.value}</p>;\n") =>
  `import { component$ } from "@qwik.dev/core";\nimport { routeLoader$ } from "@qwik.dev/router";\n${own}\nexport const useA = routeLoader$(({ params }) => {\n  return params.id;\n});\n\nexport default component$(() => {\n${body}});\n`

test("a guard of a layout or a page is a row of its own beside the handler a loader becomes", async () => {
  const dir = await tree({
    "src/routes/admin/layout.tsx":
      'export const onRequest = ({ redirect }) => {\n  throw redirect(302, "/login");\n};\n',
    "src/routes/admin/index.tsx": LOADER_PAGE("\nexport const onGet = () => {};\n"),
  })
  const { migration } = await planApp(dir, qwikCity)
  const guards = migration.uses.filter((use) => /^on[A-Z]/.test(use.source))
  expect(guards.map((use) => [use.path, use.source, use.status])).toEqual([
    ["src/routes/admin/index.tsx", "onGet", "manual"],
    ["src/routes/admin/layout.tsx", "onRequest", "manual"],
  ])
  expect(guards[1]!.note).toContain("does not run for the address of a handler")
  expect(guards[0]!.note).toEndWith("one that answers the request itself is a `defineHandler({ route, raw: true })`")
})

test.each([
  ['import { useData } from "./mine";\n', "the page has a `useData` of its own"],
  ["\nconst useData = () => 1;\n", "the page has a `useData` of its own"],
  ['import { read } from "./mine";\n', "the page imports read from ./mine"],
  ["\nconst param = 1;\n", "the page has a param of its own"],
  ["\nconst reads = [];\n", "the page has a reads of its own"],
])("a page with %j keeps its loader", async (own, reason) => {
  const dir = await tree({ "src/routes/a/[id]/index.tsx": LOADER_PAGE(own) })
  const { changes, migration } = await planApp(dir, qwikCity)
  expect(migration.uses.find((use) => use.source === "routeLoader$")?.note).toStartWith(reason)
  expect(changes.some((change) => change.to.startsWith("server/"))).toBe(false)
})

test("each call of one loader in a file gets a free name", async () => {
  const more = ["B", "C", "D"]
    .map((name) => `export const ${name} = component$(() => {\n  const a = useA();\n  return <p>{a.value}</p>;\n});\n`)
    .join("")
  const dir = await tree({ "src/routes/a/[id]/index.tsx": LOADER_PAGE(`\n${more}`) })
  const { changes } = await planApp(dir, qwikCity)
  const after = changes.find((change) => change.to === "app/pages/a/[id]/index.tsx")!.after
  expect([...after.matchAll(/const (\w+) = useData\(reads\)/g)].map((found) => found[1])).toEqual([
    "loaded",
    "loadedData",
    "pageData",
    "loaded2",
  ])
})

test("an object head becomes meta.head with link, script and style; a function, a frontmatter key and an existing meta are left", async () => {
  const dir = await tree({
    "src/routes/a/index.tsx":
      'import type { DocumentHead } from "@qwik.dev/router";\n\nexport const head: DocumentHead = {\n  title: "A",\n  scripts: [{ src: "/a.js" }],\n  styles: [{ style: "p{}" }],\n};\n',
    "src/routes/b/index.tsx":
      'import type { DocumentHead } from "@qwik.dev/router";\n\nexport const head: DocumentHead = ({ url }) => ({ title: url.pathname });\n',
    "src/routes/c/index.tsx": 'export const head = { title: "C", frontmatter: { a: 1 } };\n',
    "src/routes/d/index.tsx": 'export const meta = { x: 1 };\nexport const head = { title: "D" };\n',
  })
  const { changes, migration } = await planApp(dir, qwikCity)
  const after = Object.fromEntries(changes.map((change) => [change.to, change.after]))
  expect(after["app/pages/a/index.tsx"]).toBe(
    '\nexport const meta = { head: {\n  title: "A",\n  script: [{ src: "/a.js" }],\n  style: [{ style: "p{}" }],\n} };\n',
  )
  const notes = migration.uses.filter((use) => use.source === "head").map((use) => `${use.path}: ${use.note}`)
  expect(notes).toEqual([
    "src/routes/a/index.tsx: an object becomes `meta.head`; a function becomes `useHead(() => …)` in the component",
    "src/routes/b/index.tsx: `head` reads `url` of its argument; write `useHead(() => …)` with `useRoute()` by hand",
    "src/routes/c/index.tsx: `frontmatter` of `head` has no counterpart; remove it by hand",
    "src/routes/d/index.tsx: the file already exports `meta`; add `head` to it by hand",
  ])
})

test("onGet and onPost of an index.ts become raw handlers with the route of the folder, and an endpoint that reads more is left", async () => {
  const dir = await tree({
    "src/routes/api/items/[id]/index.ts":
      'import type { RequestHandler } from "@qwik.dev/router";\n\nexport const onGet: RequestHandler = ({ params, json }) => {\n  json(200, { id: params.id });\n};\n\nexport async function onPost({ query, json }) {\n  json(201, { q: query.get("q") });\n}\n',
    "src/routes/api/head/index.ts": 'export const onGet = ({ headers }) => { headers.set("a", "b"); };\n',
    "src/routes/api/all/index.ts": "export const onRequest = () => {};\n",
  })
  const { changes, migration } = await planApp(dir, qwikCity)
  const created = Object.fromEntries(changes.map((change) => [change.path, change.after]))
  expect(created["server/routes/api/items/[id].ts"]).toContain('route: "/api/items/:id"')
  expect(created["server/routes/api/items/[id].ts"]).toContain('method: "POST"')
  expect(created["server/routes/api/items/[id].ts"]).toContain("const onGet = ({ params, json }) => {")
  expect(created["server/index.ts"]).toBe(
    'export { getApiItemsId } from "./routes/api/items/[id].ts";\nexport { postApiItemsId } from "./routes/api/items/[id].ts";\n',
  )
  const notes = migration.uses
    .filter((use) => use.source === "src/routes/**/index.{ts,js}")
    .map((use) => `${use.path}: ${use.note ?? "–"}`)
  expect(notes).toEqual([
    'src/routes/api/all/index.ts: exports `onRequest`; write a handler with `method: "*"` by hand',
    "src/routes/api/head/index.ts: `onGet` reads `headers` of the event; read the request from `event` in a handler by hand",
    "src/routes/api/items/[id]/index.ts: –",
  ])
})

test("a .css file moves with the component that imports it, and its ?inline import follows", async () => {
  const dir = await tree({
    "src/routes/layout.tsx":
      'import styles from "./styles.css?inline";\nimport "../components/a.module.css";\n\nexport const s = styles;\n',
    "src/routes/styles.css": "p { color: red }\n",
    "src/components/a.module.css": ".a {}\n",
  })
  const { changes } = await planApp(dir, qwikCity)
  const moved = Object.fromEntries(changes.map((change) => [change.path, change.to]))
  expect(moved["src/routes/styles.css"]).toBe("app/pages/styles.css")
  expect(moved["src/components/a.module.css"]).toBe("app/components/a.module.css")
  expect(changes.find((change) => change.to === "app/layouts/default.tsx")?.after).toBe(
    'import styles from "../pages/styles.css?inline";\nimport "../components/a.module.css";\n\nexport const s = styles;\n',
  )
})

test("a function head becomes useHead in the component, resolveValue of the loader reads useData(reads), and a head that reads params is left", async () => {
  const dir = await tree({
    "src/routes/a/index.tsx":
      'import { component$ } from "@qwik.dev/core";\nimport { routeLoader$, type DocumentHead } from "@qwik.dev/router";\n\nexport const useA = routeLoader$(async () => {\n  return { title: "A" };\n});\n\nexport default component$(() => {\n  const a = useA();\n  return <p>{a.value.title}</p>;\n});\n\nexport const head: DocumentHead = ({ resolveValue }) => ({\n  title: resolveValue(useA).title,\n});\n',
    "src/routes/b/index.tsx":
      'import { component$ } from "@qwik.dev/core";\n\nexport default component$(() => {\n  return <p>b</p>;\n});\n\nexport const head = () => ({ title: "B" });\n',
    "src/routes/c/index.tsx":
      'import { component$ } from "@qwik.dev/core";\n\nexport default component$(() => <p>c</p>);\n\nexport const head = ({ params }) => ({ title: params.id });\n',
  })
  const { changes, migration } = await planApp(dir, qwikCity)
  const after = Object.fromEntries(changes.map((change) => [change.to, change.after]))
  expect(after["app/pages/a/index.tsx"]).toBe(
    'import { component$, useComputed$ } from "@qwik.dev/core";\nimport { useData, useHead, read } from "@hamur/adapter-qwik";\nimport { loadA } from "#server";\n\nexport const reads = { a: read(loadA) };\n\nexport default component$(() => {\n  const loaded = useData(reads)\n  const headData = useComputed$(() => loaded.value.a);\n  useHead(() => ({\n  title: headData.value.title,\n}));\n  const loadedData = useData(reads)\n  const a = useComputed$(() => loadedData.value.a);\n  return <p>{a.value.title}</p>;\n});\n',
  )
  expect(after["app/pages/b/index.tsx"]).toBe(
    'import { component$ } from "@qwik.dev/core";\nimport { useHead } from "@hamur/adapter-qwik";\n\nexport default component$(() => {\n  useHead(() => ({ title: "B" }));\n  return <p>b</p>;\n});\n',
  )
  expect(migration.uses.find((use) => use.path === "src/routes/c/index.tsx" && use.source === "head")?.note).toBe(
    "`head` reads `params` of its argument; write `useHead(() => …)` with `useRoute()` by hand",
  )
})

test("a head that reads a loader that is left is left too", async () => {
  const dir = await tree({
    "src/routes/a/index.tsx":
      'import { component$ } from "@qwik.dev/core";\nimport { routeLoader$ } from "@qwik.dev/router";\n\nexport const useA = routeLoader$(({ cookie }) => {\n  return { title: cookie.get("a") };\n});\n\nexport default component$(() => {\n  const a = useA();\n  return <p>{a.value.title}</p>;\n});\n\nexport const head = ({ resolveValue }) => ({ title: resolveValue(useA).title });\n',
  })
  const { changes, migration } = await planApp(dir, qwikCity)
  const page = changes.find((change) => change.to === "app/pages/a/index.tsx")!.after
  expect(page).toContain("export const head = ({ resolveValue })")
  expect(page).not.toContain("useData")
  expect(migration.uses.find((use) => use.source === "head")?.note).toBe(
    "`resolveValue` reads a `routeLoader$` that is left; write `useHead(() => …)` with the data of its handler by hand",
  )
})

test("mdx and mdxPlugins of qwikRouter() become markdown in a new hamur.config.ts, and an existing hamur.config.ts is not overwritten", async () => {
  const vite =
    'import { qwikRouter } from "@qwik.dev/router/vite";\nimport rehypeSlug from "rehype-slug";\n\nexport default { plugins: [qwikRouter({ mdxPlugins: { remarkGfm: true, rehypeAutolinkHeadings: true }, mdx: { rehypePlugins: [rehypeSlug] } })] };\n'
  const dir = await tree({ "vite.config.ts": vite })
  const { changes } = await planApp(dir, qwikCity)
  expect(changes.find((change) => change.path === "hamur.config.ts")?.after).toBe(
    'import { defineConfig } from "hamur";\nimport remarkGfm from "remark-gfm";\nimport rehypeSlug from "rehype-slug";\n\nexport default defineConfig(() => ({\n  framework: "qwik",\n  app: {\n    trailingSlash: "always",\n  },\n  markdown: {\n    remarkPlugins: [remarkGfm],\n    rehypePlugins: [rehypeSlug],\n    headingLinks: "prepend",\n  },\n}));\n',
  )
  const taken = await tree({ "vite.config.ts": vite, "hamur.config.ts": "export default {};\n" })
  const planned = await planApp(taken, qwikCity)
  expect(planned.changes.find((change) => change.path === "hamur.config.ts")).toBeUndefined()
  expect(planned.migration.uses.find((use) => use.source === "qwikRouter")?.note).toBe(
    "hamur.config.ts already exists; move it by hand",
  )
})

test("a trailingSlash qwikRouter() does not write out leaves hamur.config.ts to the reader", async () => {
  for (const options of ["{ trailingSlash }", "{ ...shared }", '{ ["trailingSlash"]: false }']) {
    const dir = await tree({
      "vite.config.ts": `import { qwikRouter } from "@qwik.dev/router/vite";\n\nexport default { plugins: [qwikRouter(${options})] };\n`,
    })
    const { changes, migration } = await planApp(dir, qwikCity)
    expect(changes.find((change) => change.path === "hamur.config.ts")).toBeUndefined()
    expect(migration.uses.find((use) => use.source === "qwikRouter")?.note).toBe(
      "the options of `qwikRouter` have a spread, a shorthand or a computed key; write `hamur.config.ts` by hand",
    )
  }
})

test("an entry file is deleted, with its text in the plan and the folders it leaves empty removed on --write", async () => {
  const dir = await tree({ "src/entry.ssr.tsx": "export default 1;\n", "src/entry.dev.tsx": "" })
  const { changes, migration } = await planApp(dir, qwikCity)
  expect(changes).toEqual([
    { path: "src/entry.dev.tsx", to: "src/entry.dev.tsx", before: "", after: "", remove: true },
    { path: "src/entry.ssr.tsx", to: "src/entry.ssr.tsx", before: "export default 1;\n", after: "", remove: true },
  ])
  expect(migration.uses.filter((use) => use.source === "src/entry.*").every((use) => use.rewrite)).toBe(true)
  const out: string[] = []
  expect(
    await run(["migrate", "qwik-city", dir, "--write", "--dry-run"], { out: (line) => out.push(line), err: () => {} }),
  ).toBe(0)
  expect(out).toContain("+++ /dev/null")
  expect(out.at(-1)).toMatch(/^would rewrite 0 files, move 0, delete 2; /)
  expect(Object.keys(await files(dir))).toContain("src/entry.ssr.tsx")
  expect(await run(["migrate", "qwik-city", dir, "--write", "--force"], { out: () => {}, err: () => {} })).toBe(0)
  expect(Object.keys(await files(dir)).filter((path) => path.startsWith("src/"))).toEqual([])
})

test("a PNG moves byte for byte on --write, and a taken target keeps it where it is", async () => {
  const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0xff, 0xfe, 0x80])
  const dir = await tree({ "src/media/a.png": "", "src/media/b.png": "", "app/media/b.png": "taken" })
  await writeFile(join(dir, "src/media/a.png"), bytes)
  const { changes, migration } = await planApp(dir, qwikCity)
  expect(changes).toEqual([{ path: "src/media/a.png", to: "app/media/a.png", after: "", binary: true }])
  expect(migration.notRead).toEqual([
    { path: "src/media/a.png", reason: "an asset; `--write` moves it to app/media/a.png", to: "app/media/a.png" },
    {
      path: "src/media/b.png",
      reason: "app/media/b.png exists; move src/media/b.png by hand or remove app/media/b.png",
    },
  ])
  const err: string[] = []
  expect(
    await run(["migrate", "qwik-city", dir, "--write", "--force"], { out: () => {}, err: (line) => err.push(line) }),
  ).toBe(0)
  expect(new Uint8Array(await readFile(join(dir, "app/media/a.png")))).toEqual(bytes)
  expect(Object.keys(await files(dir))).toContain("src/media/b.png")
  expect(Object.keys(await files(dir))).not.toContain("src/media/a.png")
  expect(await readFile(join(dir, "app/media/b.png"), "utf8")).toBe("taken")
})

test("an image or a font under src/ is listed under Not read with its path under app/, and imports of it name that path", async () => {
  const dir = await tree({
    "src/media/logo.svg": "<svg/>",
    "public/favicon.svg": "<svg/>",
    "src/components/logo.tsx": 'import logo from "../media/logo.svg";\nexport const l = logo;\n',
  })
  const { changes, migration } = await planApp(dir, qwikCity)
  expect(migration.notRead).toEqual([
    {
      path: "src/media/logo.svg",
      reason: "an asset; `--write` moves it to app/media/logo.svg",
      to: "app/media/logo.svg",
    },
  ])
  expect(changes.find((change) => change.to === "app/components/logo.tsx")?.after).toBe(
    'import logo from "../media/logo.svg";\nexport const l = logo;\n',
  )
})

test("a folder's layout.tsx becomes its parent page, a group's its (group).tsx, migrate-v2's loader goes, and a taken parent page leaves the layout with its reason", async () => {
  const dir = await tree({
    "src/routes/layout.tsx":
      'import { component$, Slot } from "@qwik.dev/core";\nimport { routeLoader$ } from "@qwik.dev/router";\n\nexport default component$(() => <Slot />);\nexport const useV1NavigationProbe = routeLoader$(() => null);\n',
    "src/routes/api/layout.tsx":
      'import { component$, Slot } from "@qwik.dev/core";\n\nexport default component$(() => <aside><Slot /></aside>);\n',
    "src/routes/api/index.mdx": "# API\n",
    "src/routes/api/pipe/index.mdx": "# pipe\n",
    "src/routes/(legal)/layout.tsx": "export default 1;\n",
    "src/routes/(legal)/contact/index.mdx": "# Contact\n",
    "src/routes/docs/layout.tsx": "export default 2;\n",
    "app/pages/docs.tsx": "taken\n",
  })
  const { changes, migration } = await planApp(dir, qwikCity)
  expect(Object.fromEntries(changes.map((change) => [change.path, change.to]))).toEqual({
    "src/routes/(legal)/contact/index.mdx": "app/pages/(legal)/contact/index.mdx",
    "src/routes/(legal)/layout.tsx": "app/pages/(legal).tsx",
    "src/routes/api/index.mdx": "app/pages/api/index.mdx",
    "src/routes/api/layout.tsx": "app/pages/api.tsx",
    "src/routes/api/pipe/index.mdx": "app/pages/api/pipe/index.mdx",
    "src/routes/layout.tsx": "app/layouts/default.tsx",
  })
  const after = Object.fromEntries(changes.map((change) => [change.to, change.after]))
  expect(after["app/pages/api.tsx"]).toBe(
    'import { component$ } from "@qwik.dev/core";\nimport { Outlet } from "@hamur/adapter-qwik";\n\nexport default component$(() => <aside><Outlet /></aside>);\n',
  )
  expect(after["app/layouts/default.tsx"]).toBe(
    'import { component$ } from "@qwik.dev/core";\nimport { Outlet } from "@hamur/adapter-qwik";\n\nexport default component$(() => <Outlet />);\n',
  )
  expect(migration.uses.find((use) => use.path === "src/routes/docs/layout.tsx")).toMatchObject({
    rewrite: false,
    note: "app/pages/docs.tsx already exists; move it by hand",
  })
})

const PAGE_WITH_LOADER = (rest: string): string =>
  `import { component$ } from "@qwik.dev/core";\nimport { routeLoader$ } from "@qwik.dev/router";\nimport { useShop } from "../../lib/shop";\n\nexport const useA = routeLoader$(async () => {\n  return { title: "A" };\n});\n\nexport default component$(() => {\n  const a = useA();\n  return <p>{a.value.title}</p>;\n});\n\n${rest}\n`

test("a head that stays keeps the loader it reads, and resolveValue of an imported loader is left", async () => {
  const dir = await tree({
    "src/routes/a/index.tsx": PAGE_WITH_LOADER(
      "export const head = ({ resolveValue, params }) => ({ title: resolveValue(useA).title + params.id });",
    ),
    "src/routes/b/index.tsx": PAGE_WITH_LOADER(
      "export const head = ({ resolveValue }) => ({ title: resolveValue(useShop).title });",
    ),
  })
  const { changes, migration } = await planApp(dir, qwikCity)
  const after = Object.fromEntries(changes.map((change) => [change.to, change.after]))
  expect(after["app/pages/a/index.tsx"]).toContain("routeLoader$(")
  expect(after["app/pages/a/index.tsx"]).toContain("export const head =")
  expect(after["app/pages/b/index.tsx"]).toContain("export const head =")
  expect(migration.uses.find((use) => use.path === "src/routes/b/index.tsx" && use.source === "head")?.note).toBe(
    "`resolveValue` reads `useShop`, not the loader of this file; write `useHead(() => …)` by hand",
  )
})

test("a head with a block body gets its keys renamed, and a statement on its line stays", async () => {
  const dir = await tree({
    "src/routes/a/index.tsx":
      'import { component$ } from "@qwik.dev/core";\n\nexport default component$(() => {\n  return <p>a</p>;\n});\n\nexport const head = () => {\n  return { title: "A", links: [], styles: [] };\n}; export const kept = 1;\n',
  })
  const { changes } = await planApp(dir, qwikCity)
  const after = changes.find((change) => change.to === "app/pages/a/index.tsx")!.after
  expect(after).toContain('return { title: "A", link: [], style: [] };')
  expect(after).toContain("export const kept = 1;")
})

test("404.tsx becomes the not-found component of its folder, its head a useHead in the component", async () => {
  const dir = await tree({
    "src/routes/404.tsx":
      'import { component$ } from "@qwik.dev/core";\nimport { type DocumentHead } from "@qwik.dev/router";\n\nexport const head: DocumentHead = () => ({\n  title: "Not found",\n  links: [{ rel: "canonical", href: "/" }],\n});\n\nexport default component$(() => (\n  <main>gone</main>\n));\n',
    "src/routes/docs/404.tsx": "export default 1;\n",
  })
  const { changes } = await planApp(dir, qwikCity)
  const after = Object.fromEntries(changes.map((change) => [change.to, change.after]))
  expect(Object.keys(after).sort()).toEqual(["app/pages/_not-found.tsx", "app/pages/docs/_not-found.tsx"])
  expect(after["app/pages/_not-found.tsx"]).toBe(
    'import { component$ } from "@qwik.dev/core";\nimport { useHead } from "@hamur/adapter-qwik";\n\nexport default component$(() => {\n  useHead(() => ({\n  title: "Not found",\n  link: [{ rel: "canonical", href: "/" }],\n}));\n  return (\n  <main>gone</main>\n);\n});\n',
  )
})

test("migrate-v2's error plugin is deleted, a plugin with no request handler moves to app/ with its importers, and a middleware plugin stays", async () => {
  const dir = await tree({
    "src/routes/plugin@000-v1-errors.ts": "export const onRequest = async (ev) => {\n  await ev.next();\n};\n",
    "src/routes/plugin@theme.ts": 'export const theme = "dark";\n',
    "src/routes/plugin@auth.ts": "export const onRequest = async ({ next }) => {\n  await next();\n};\n",
    "src/components/header.tsx": 'import { theme } from "~/routes/plugin@theme";\n\nexport const t = theme;\n',
  })
  const { changes, migration } = await planApp(dir, qwikCity)
  const moved = Object.fromEntries(changes.map((change) => [change.path, change.remove ? "deleted" : change.to]))
  expect(moved["src/routes/plugin@000-v1-errors.ts"]).toBe("deleted")
  expect(moved["src/routes/plugin@theme.ts"]).toBe("app/plugin@theme.ts")
  expect(moved["src/routes/plugin@auth.ts"]).toBeUndefined()
  expect(changes.find((change) => change.to === "app/components/header.tsx")?.after).toBe(
    'import { theme } from "#app/plugin@theme";\n\nexport const t = theme;\n',
  )
  expect(migration.uses.find((use) => use.path === "src/routes/plugin@auth.ts")?.status).toBe("manual")
})

test("a .tsx or .mdx beside a route moves as _<name> with its importers, and one whose _ name is a convention file is left", async () => {
  const dir = await tree({
    "src/routes/guides/CodemodEditor.tsx": "export const CodemodEditor = 1;\n",
    "src/routes/guides/Error.tsx": "export const E = 1;\n",
    "src/routes/guides/snippet.mdx": "Hello\n",
    "src/routes/guides/_Own.tsx": "export const O = 1;\n",
    "src/routes/guides/intro/index.mdx":
      'import { CodemodEditor } from "../CodemodEditor";\nimport { O } from "../_Own";\n\n<CodemodEditor />\n',
  })
  const { changes, migration } = await planApp(dir, qwikCity)
  expect(Object.fromEntries(changes.map((change) => [change.path, change.to]))).toEqual({
    "src/routes/guides/CodemodEditor.tsx": "app/pages/guides/_CodemodEditor.tsx",
    "src/routes/guides/_Own.tsx": "app/pages/guides/_Own.tsx",
    "src/routes/guides/intro/index.mdx": "app/pages/guides/intro/index.mdx",
    "src/routes/guides/snippet.mdx": "app/pages/guides/_snippet.mdx",
  })
  expect(changes.find((change) => change.to === "app/pages/guides/intro/index.mdx")?.after).toBe(
    'import { CodemodEditor } from "../_CodemodEditor";\nimport { O } from "../_Own";\n\n<CodemodEditor />\n',
  )
  expect(migration.uses.find((use) => use.path === "src/routes/guides/Error.tsx")?.note).toBe(
    "`_Error.tsx` would read as the `_error` file of the folder; move it out of `app/pages/` by hand",
  )
})

test("an image of src/routes/ moves beside its page under app/pages, a .json of src/ moves to app/, imports of both follow, and ?jsx is reported", async () => {
  const dir = await tree({
    "src/routes/blog/post/cover.jpg": "JPEG",
    "src/routes/blog/post/index.mdx": 'import Cover from "./cover.jpg?jsx";\n\n<Cover />\n',
    "src/json/grammar.json": "{}\n",
    "src/components/editor.ts":
      'import grammar from "../json/grammar.json";\nimport raw from "~/json/grammar.json?raw";\n\nexport const g = [grammar, raw];\n',
  })
  const { changes, migration } = await planApp(dir, qwikCity)
  expect(changes.filter((change) => change.binary).map((change) => [change.path, change.to])).toEqual([
    ["src/json/grammar.json", "app/json/grammar.json"],
    ["src/routes/blog/post/cover.jpg", "app/pages/blog/post/cover.jpg"],
  ])
  expect(changes.find((change) => change.to === "app/components/editor.ts")?.after).toBe(
    'import grammar from "../json/grammar.json";\nimport raw from "#app/json/grammar.json?raw";\n\nexport const g = [grammar, raw];\n',
  )
  expect(migration.uses.find((use) => use.source === "?jsx")).toMatchObject({
    path: "src/routes/blog/post/index.mdx",
    hamur: "`?meta`",
    status: "manual",
  })
})

test("~/ of a folder names the folder's index file, and ~/ of a file keeps its form", async () => {
  const dir = await tree({
    "src/components/index.ts": 'export * from "./button";\n',
    "src/components/button.tsx": "export const Button = 1;\n",
    "src/utils/format.ts": "export const format = 1;\n",
    "src/hooks/index.tsx": "export const useX = 1;\n",
    "src/routes/index.tsx":
      'import { Button } from "~/components";\nimport { format } from "~/utils/format";\nimport { useX } from "~/hooks";\nimport { Button as B } from "~/components/button";\n\nexport const all = [Button, format, useX, B];\n',
  })
  const { changes } = await planApp(dir, qwikCity)
  expect(changes.find((change) => change.to === "app/pages/index.tsx")?.after).toBe(
    'import { Button } from "#app/components/index.ts";\nimport { format } from "#app/utils/format";\nimport { useX } from "#app/hooks/index.tsx";\nimport { Button as B } from "#app/components/button";\n\nexport const all = [Button, format, useX, B];\n',
  )
})

test("hamur.config.ts gets the trailing slash, tailwind, mdxPlugins beside mdx, the statements a plugin uses, and [plugin, a, b] as a function", async () => {
  const dir = await tree({
    "vite.config.ts":
      "import { qwikRouter } from '@qwik.dev/router/vite';\nimport rehypeShiki from '@shikijs/rehype/core';\nimport tailwindcss from '@tailwindcss/vite';\nimport { readFileSync } from 'node:fs';\nimport { getSingletonHighlighter } from 'shiki';\nimport { defineConfig } from 'vite';\n\nconst highlighter = await getSingletonHighlighter();\nawait highlighter.loadTheme(JSON.parse(readFileSync('./theme.json', 'utf8')));\nconst unused = 1;\n\nexport default defineConfig(() => {\n  return {\n    plugins: [\n      qwikRouter({\n        mdxPlugins: {\n          remarkGfm: true,\n          rehypeSyntaxHighlight: false,\n        },\n        mdx: {\n          rehypePlugins: [\n            [\n              rehypeShiki,\n              highlighter,\n              {\n                themes: {\n                  light: 'Light',\n                },\n              },\n            ],\n          ],\n        },\n      }),\n      tailwindcss(),\n    ],\n  };\n});\n",
  })
  const { changes, migration } = await planApp(dir, qwikCity)
  expect(changes.find((change) => change.path === "hamur.config.ts")?.after).toBe(
    "import { defineConfig } from 'hamur';\nimport tailwind from '@hamur/tailwind';\nimport remarkGfm from 'remark-gfm';\nimport rehypeShiki from '@shikijs/rehype/core';\nimport { readFileSync } from 'node:fs';\nimport { getSingletonHighlighter } from 'shiki';\n\nconst highlighter = await getSingletonHighlighter();\nawait highlighter.loadTheme(JSON.parse(readFileSync('./theme.json', 'utf8')));\n\nexport default defineConfig(() => ({\n  framework: 'qwik',\n  use: [tailwind()],\n  app: {\n    trailingSlash: 'always',\n  },\n  markdown: {\n    remarkPlugins: [remarkGfm],\n    rehypePlugins: [\n      () => rehypeShiki(highlighter, {\n        themes: {\n          light: 'Light',\n        },\n      }),\n    ],\n  },\n}));\n",
  )
  expect(migration.uses.find((use) => use.source === "@tailwindcss/vite")).toMatchObject({
    status: "same",
    rewrite: true,
  })
  const left = await tree({
    "vite.config.ts":
      'import { qwikRouter } from "@qwik.dev/router/vite";\nimport tailwindcss from "@tailwindcss/vite";\n\nexport default () => {\n  const plugin = () => {};\n  return { plugins: [qwikRouter({ trailingSlash: false, mdx: { rehypePlugins: [plugin] } }), tailwindcss()] };\n};\n',
  })
  const planned = await planApp(left, qwikCity)
  expect(planned.changes.find((change) => change.path === "hamur.config.ts")).toBeUndefined()
  expect(
    planned.migration.uses.filter((use) => use.note?.startsWith("a plugin uses `plugin`")).map((use) => use.source),
  ).toEqual(["qwikRouter", "@tailwindcss/vite"])
})

test("a frontmatter meta list becomes meta.head.meta with title and description beside it, and a meta mapping stays", async () => {
  const dir = await tree({
    "src/routes/contact/index.mdx":
      '---\ntitle: Contact\ndescription: "Write to us"\nmeta:\n  - name: robots\n    content: noindex, nofollow\n---\n\n# Contact\n',
    "src/routes/plain/index.md": "---\ntitle: Plain\nmeta:\n  layout: wide\n---\n\n# Plain\n",
  })
  const { changes } = await planApp(dir, qwikCity)
  const after = Object.fromEntries(changes.map((change) => [change.to, change.after]))
  expect(after["app/pages/contact/index.mdx"]).toBe(
    '---\nmeta:\n  head:\n    title: Contact\n    meta:\n      - name: description\n        content: "Write to us"\n      - name: robots\n        content: noindex, nofollow\n---\n\n# Contact\n',
  )
  expect(after["app/pages/plain/index.md"]).toBe("---\ntitle: Plain\nmeta:\n  layout: wide\n---\n\n# Plain\n")
})

test("LinkProps moves to the adapter, and a component$<LinkProps> that spreads its props into Link takes href and passes to", async () => {
  const dir = await tree({
    "src/components/link.tsx":
      "import { component$, Slot } from '@qwik.dev/core';\nimport type { LinkProps } from '@qwik.dev/router';\nimport { Link as RouterLink } from '@qwik.dev/router';\n\nexport const Link = component$<LinkProps>((props) => {\n  return (\n    <RouterLink {...props} title={props.href} prefetch={props.prefetch ?? false}>\n      <Slot />\n    </RouterLink>\n  );\n});\n",
    "src/components/card.tsx":
      "import { Link, type LinkProps } from '@qwik.dev/router';\n\nexport const Card = (props: { to: string }) => <Link {...props} />;\nexport type P = LinkProps;\n",
  })
  const { changes } = await planApp(dir, qwikCity)
  const after = Object.fromEntries(changes.map((change) => [change.to, change.after]))
  expect(after["app/components/link.tsx"]).toBe(
    "import { component$, Slot } from '@qwik.dev/core';\nimport { Link as RouterLink, type LinkProps } from '@hamur/adapter-qwik';\n\nexport const Link = component$<Omit<LinkProps, 'to' | 'href'> & { href: string }>(({ href, ...props }) => {\n  return (\n    <RouterLink {...props} to={href} title={href} prefetch={props.prefetch ?? false}>\n      <Slot />\n    </RouterLink>\n  );\n});\n",
  )
  expect(after["app/components/card.tsx"]).toBe(
    "import { Link, type LinkProps } from '@hamur/adapter-qwik';\n\nexport const Card = (props: { to: string }) => <Link {...props} />;\nexport type P = LinkProps;\n",
  )
})

test("tsconfig.json extends .hamur/tsconfig.json, without the options Hamur sets, and its paths follow the move", async () => {
  const dir = await tree({
    "tsconfig.json":
      '{\n  // the app\n  "compilerOptions": {\n    "target": "ES2017",\n    "lib": ["es2022", "DOM"],\n    "jsxImportSource": "@qwik.dev/core",\n    "resolveJsonModule": true,\n    "types": ["node", "vite/client"],\n    "paths": { "~/*": ["./src/*"] }\n  },\n  "include": ["scripts", "src", "./*.config.ts"],\n  "exclude": ["src/routes/guides/zod"]\n}\n',
  })
  const { changes } = await planApp(dir, qwikCity)
  expect(JSON.parse(changes.find((change) => change.path === "tsconfig.json")!.after)).toEqual({
    extends: "./.hamur/tsconfig.json",
    compilerOptions: { lib: ["es2022", "DOM"], resolveJsonModule: true },
    include: ["app", "server", ".hamur/types", "hamur.config.ts", "scripts"],
    exclude: ["app/pages/guides/zod"],
  })
})

test("_redirects, _headers and import.meta.env are reported with their Hamur equivalent", async () => {
  const dir = await tree({
    "public/_redirects": "/guides/ /guides/intro/ 302\n",
    "public/_headers": "/*\n  X-Frame-Options: DENY\n",
    "public/robots.txt": "User-agent: *\n",
    "src/components/search.tsx":
      "export const appId = import.meta.env.PUBLIC_APP_ID;\nexport const dev = import.meta.env.DEV;\n",
  })
  const { migration } = await planApp(dir, qwikCity)
  expect(
    migration.uses
      .filter((use) => use.status === "manual")
      .map((use) => `${use.path}:${use.lines.join(",")} ${use.source} ${use.hamur}`),
  ).toEqual([
    "public/_headers:1 public/_headers `routeRules`",
    "public/_redirects:1 public/_redirects `routeRules`",
    "src/components/search.tsx:1,2 import.meta.env `app/env.ts`",
  ])
})

test("a function head renames links, scripts and styles, and one with frontmatter is left", async () => {
  const dir = await tree({
    "src/routes/api/index.tsx":
      'import { component$ } from "@qwik.dev/core";\n\nexport default component$(() => {\n  return <p>api</p>;\n});\n\nexport const head = () => ({\n  title: "API",\n  frontmatter: { contributors: ["a"] },\n});\n',
    "src/routes/b/index.tsx":
      'import { component$ } from "@qwik.dev/core";\n\nexport default component$(() => {\n  return <p>b</p>;\n});\n\nexport const head = () => ({\n  title: "B",\n  scripts: [{ src: "/b.js" }],\n});\n',
  })
  const { changes, migration } = await planApp(dir, qwikCity)
  expect(changes.find((change) => change.to === "app/pages/b/index.tsx")?.after).toBe(
    'import { component$ } from "@qwik.dev/core";\nimport { useHead } from "@hamur/adapter-qwik";\n\nexport default component$(() => {\n  useHead(() => ({\n  title: "B",\n  script: [{ src: "/b.js" }],\n}));\n  return <p>b</p>;\n});\n',
  )
  expect(migration.uses.find((use) => use.path === "src/routes/api/index.tsx" && use.source === "head")?.note).toBe(
    "`frontmatter` of `head` has no counterpart; remove it by hand",
  )
})

test("a loader takes the type declarations it uses into its handler, and one that reads import.meta.glob is left", async () => {
  const dir = await tree({
    "src/routes/blog/[slug]/index.tsx":
      'import { component$ } from "@qwik.dev/core";\nimport { routeLoader$ } from "@qwik.dev/router";\n\ntype Post = {\n  title: string;\n};\n\ninterface Page {\n  posts: Post[];\n}\n\nexport const usePosts = routeLoader$(async ({ params }): Promise<Page> => {\n  return { posts: [{ title: params.slug }] };\n});\n\nexport default component$(() => {\n  const page = usePosts();\n  return <p>{page.value.posts.length}</p>;\n});\n',
    "src/routes/blog/index.tsx":
      'import { component$ } from "@qwik.dev/core";\nimport { routeLoader$ } from "@qwik.dev/router";\n\nexport const usePosts = routeLoader$(async () => {\n  return Object.keys(import.meta.glob("./**/index.mdx"));\n});\n\nexport default component$(() => {\n  const posts = usePosts();\n  return <p>{posts.value.length}</p>;\n});\n',
  })
  const { changes, migration } = await planApp(dir, qwikCity)
  expect(changes.find((change) => change.path === "server/pages/blog/[slug]/index.ts")?.after).toBe(
    'import { defineHandler } from "hamur/server";\n\ntype Post = {\n  title: string;\n};\n\ninterface Page {\n  posts: Post[];\n}\n\nconst usePosts = async ({ params }): Promise<Page> => {\n  return { posts: [{ title: params.slug }] };\n};\n\nexport const loadBlogSlug = defineHandler({ method: "GET", handler: usePosts });\n',
  )
  expect(
    migration.uses.find((use) => use.path === "src/routes/blog/index.tsx" && use.source === "routeLoader$")?.note,
  ).toBe(
    "the loader reads `import.meta.glob`, whose paths are relative to the page and which, for `.mdx` files, pulls every page into the handler; write the handler by hand",
  )
})

test("QwikRouterMockProvider has no counterpart and the note names the test helpers", () => {
  const row = qwikCity.rows.find((candidate) => nameOfRow(candidate) === "QwikRouterMockProvider")
  expect([row?.status, row?.hamur]).toEqual(["none", "–"])
  expect(row?.note).toContain("`setup()` and `createPage()` of `hamur/test`")
})

test("the menu reader that --write writes is the text of the type-checked sample", async () => {
  const sample = await Bun.file(join(ROOT, "apps/web/samples/qwik-city/menu.ts")).text()
  expect((await import("./qwik-menu.ts")).MENU_READER).toBe(sample)
})
