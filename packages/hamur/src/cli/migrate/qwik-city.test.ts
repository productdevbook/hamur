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
  expect(out[0]).toMatch(/^hamur migrate qwik-city: \d+ uses in 15 files: \d+ same, \d+ manual, \d+ none$/)
  expect(out[1]).toMatch(/^Rewrote 9 files, moved 10, deleted 1; \d+ uses are left to do \(hamur-migration\.md\)$/)
  const written = await files(dir)
  expect(written["hamur-migration.md"]).toContain("| done |")
  delete written["hamur-migration.md"]
  expect(written).toEqual(await files(join(ROOT, "tests/fixtures/migrate-qwik-city-out")))
})

test("a route moves under app/pages with its folders, a layout becomes a layout or a route template, and the files beside a route follow", async () => {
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
    "src/components/button.tsx": "app/components/button.tsx",
    "src/routes/(app)/dash/index.jsx": "app/pages/(app)/dash/index.jsx",
    "src/routes/docs/[...rest]/index.tsx": "app/pages/docs/[...rest]/index.tsx",
    "src/routes/docs/helpers.ts": "app/pages/docs/helpers.ts",
    "src/routes/docs/layout.tsx": "app/pages/docs/_template.tsx",
    "src/routes/docs/menu.md": "app/content/menus/docs.md",
    "src/routes/index.tsx": "app/pages/index.tsx",
    "src/routes/layout.tsx": "app/layouts/default.tsx",
    "src/routes/menu.md": "app/content/menus/index.md",
  })
})

test("a named layout, a page that names its layout, a plugin and the root component are reported and not moved", async () => {
  const dir = await tree({
    "src/routes/layout-blog.tsx": "",
    "src/routes/blog/index@print.tsx": "",
    "src/routes/plugin@auth.ts": "",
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
  expect(after["app/pages/solo/_template.tsx"]).toBe(
    'import { component$ } from "@qwik.dev/core";\nimport { Outlet } from "@hamur/adapter-qwik";\n\nexport default component$(() => <Outlet />);\n',
  )
  expect(after["app/components/card.tsx"]).toBe(
    'import { component$, Slot } from "@qwik.dev/core";\n\nexport const Card = component$(() => <Slot />);\n',
  )
  expect(migration.uses.find((use) => use.path === "src/components/card.tsx" && use.source === "Slot")?.note).toBe(
    "`Slot` projects the children of a component; a component of Hamur keeps it",
  )
})

test("a routeLoader$ becomes a GET handler, a load file and useData(), and a loader that reads more than params is left with its reason", async () => {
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
  expect(after["app/pages/item/[id]/index.load.ts"]).toContain(
    "export const load = (({ params, query }) => loadItemId({ params, query }))",
  )
  expect(after["app/pages/item/[id]/index.tsx"]).toBe(
    'import { component$ } from "@qwik.dev/core";\nimport { useData } from "@hamur/adapter-qwik";\n\nexport default component$(() => {\n  const item = useData();\n  return <p>{item.value.id}</p>;\n});\n',
  )
  const notes = migration.uses
    .filter((use) => use.source === "routeLoader$")
    .map((use) => `${use.path}: ${use.note ?? "–"}`)
  expect(notes).toEqual([
    "src/routes/cookie/index.tsx: reads `cookie` of the event; read the request from `event` in a handler by hand",
    "src/routes/item/[id]/index.tsx: –",
    "src/routes/layout.tsx: a loader of a layout or of another file; a layout has no `load`, so each page reads its own data",
    "src/routes/two/index.tsx: more than one `routeLoader$` in the file; move each to a handler by hand",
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

test("a function head becomes useHead in the component, resolveValue of the loader reads useData, and a head that reads params is left", async () => {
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
    'import { component$ } from "@qwik.dev/core";\nimport { useData, useHead } from "@hamur/adapter-qwik";\n\nexport default component$(() => {\n  const headData = useData();\n  useHead(() => ({\n  title: headData.value.title,\n}));\n  const a = useData();\n  return <p>{a.value.title}</p>;\n});\n',
  )
  expect(after["app/pages/b/index.tsx"]).toBe(
    'import { component$ } from "@qwik.dev/core";\nimport { useHead } from "@hamur/adapter-qwik";\n\nexport default component$(() => {\n  useHead(() => ({ title: "B" }));\n  return <p>b</p>;\n});\n',
  )
  expect(migration.uses.find((use) => use.path === "src/routes/c/index.tsx" && use.source === "head")?.note).toBe(
    "`head` reads `params` of its argument; write `useHead(() => …)` with `useRoute()` by hand",
  )
})

test("mdx and mdxPlugins of qwikRouter() become markdown in a new hamur.config.ts, and an existing hamur.config.ts is not overwritten", async () => {
  const vite =
    'import { qwikRouter } from "@qwik.dev/router/vite";\nimport rehypeSlug from "rehype-slug";\n\nexport default { plugins: [qwikRouter({ mdx: { rehypePlugins: [rehypeSlug], mdxPlugins: { remarkGfm: true, rehypeAutolinkHeadings: true } } })] };\n'
  const dir = await tree({ "vite.config.ts": vite })
  const { changes } = await planApp(dir, qwikCity)
  expect(changes.find((change) => change.path === "hamur.config.ts")?.after).toBe(
    'import { defineConfig } from "hamur";\nimport remarkGfm from "remark-gfm";\nimport rehypeSlug from "rehype-slug";\n\nexport default defineConfig({\n  framework: "qwik",\n  markdown: {\n    remarkPlugins: [remarkGfm],\n    rehypePlugins: [rehypeSlug],\n    headingLinks: "prepend",\n  },\n});\n',
  )
  const taken = await tree({ "vite.config.ts": vite, "hamur.config.ts": "export default {};\n" })
  const planned = await planApp(taken, qwikCity)
  expect(planned.changes.find((change) => change.path === "hamur.config.ts")).toBeUndefined()
  expect(planned.migration.uses.find((use) => use.source === "qwikRouter")?.note).toBe(
    "hamur.config.ts already exists; move it by hand",
  )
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
