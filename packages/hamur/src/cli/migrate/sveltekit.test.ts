import { afterAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { planApp } from "./engine.ts"
import { sveltekit } from "./sveltekit.ts"
import type { MigrationRow } from "./types.ts"

const PAGE = "apps/web/content/15.7-migrating-from-sveltekit.md"
const page = await Bun.file(join(import.meta.dir, "../../../../..", PAGE)).text()
const made: string[] = []

afterAll(async () => {
  for (const dir of made) await rm(dir, { recursive: true, force: true })
})

async function tree(files: Record<string, string>): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-migrate-sveltekit-"))
  made.push(dir)
  const all = { "package.json": '{ "dependencies": { "@sveltejs/kit": "^2.0.0" } }\n', ...files }
  for (const [path, text] of Object.entries(all)) {
    await mkdir(dirname(join(dir, path)), { recursive: true })
    await writeFile(join(dir, path), text)
  }
  return dir
}

interface PageRow {
  line: number
  sveltekit: string
  hamur: string
  /** In a table whose columns are SvelteKit, then Hamur. */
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
        sveltekit: cells[0]!,
        hamur: cells[1] ?? "",
        mapping: header[0]!.startsWith("SvelteKit") && (header[1] ?? "").startsWith("Hamur"),
      })
  })
  return rows
}

const spans = (cell: string): string[] => [...cell.matchAll(/`([^`]+)`/g)].map((found) => found[1]!)
/** A SvelteKit cell that is only names, such as "`goto`, `invalidate`"; a cell with prose around them describes a case, not the name. */
const ONLY_NAMES = /^`[^`]+`(?:(?:,\s+and\s+|,\s*|\s+and\s+)`[^`]+`)*$/

/** The name a code span of a SvelteKit cell stands for: `invalidateAll()` is `invalidateAll`. */
function nameOf(span: string): string {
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
      return match.glob
    case "directive":
      return JSON.stringify(match.name)
    default:
      return match.name
  }
}

function agrees(row: MigrationRow, hamur: string, name: string): boolean {
  const none = /^none\b/i.test(hamur)
  if (row.status === "none" || none) return row.status === "none" && none
  const target = /`([^`]+)`/.exec(row.hamur)?.[1] ?? row.hamur
  return hamur.includes(target) || (target === name && /^(?:the )?same\b/i.test(hamur))
}

test(`every row of ${PAGE} that names a SvelteKit name of the table agrees with it`, () => {
  const disagreements: string[] = []
  for (const row of pageRows().filter((candidate) => candidate.mapping && ONLY_NAMES.test(candidate.sveltekit))) {
    for (const name of spans(row.sveltekit).map(nameOf)) {
      const named = sveltekit.rows.filter((candidate) => nameOfRow(candidate) === name)
      if (named.length && !named.some((candidate) => agrees(candidate, row.hamur, name))) {
        disagreements.push(
          `${PAGE}:${row.line} ${name}: the page says "${row.hamur}", cli/migrate/sveltekit.ts says ${[...new Set(named.map((candidate) => `${candidate.status} ${candidate.hamur}`))].join(" or ")}`,
        )
      }
    }
  }
  expect(disagreements).toEqual([])
})

test(`every name of the table is in a table of ${PAGE}`, () => {
  const named = pageRows().flatMap((row) => spans(row.sveltekit).map(nameOf))
  const missing = [...new Set(sveltekit.rows.map(nameOfRow))].filter((name) => !named.includes(name))
  expect(missing).toEqual([])
})

test("a row has the fields its status needs", () => {
  for (const row of sveltekit.rows) {
    const at = `${row.match.kind} ${nameOfRow(row)}`
    if (row.status !== "same") expect(`${at}: ${typeof row.note}`).toBe(`${at}: string`)
    if (row.status === "none") expect(`${at}: ${row.hamur} ${row.rewrite === undefined}`).toBe(`${at}: – true`)
    if (row.note !== undefined) expect(`${at}: ${row.note.endsWith(".")}`).toBe(`${at}: false`)
    if (row.status === "same") expect(`${at}: ${row.rewrite !== undefined}`).toBe(`${at}: true`)
  }
})

test("shallow routing and the update store are rows of the router and of the update hook", () => {
  const row = (name: string) => sveltekit.rows.find((candidate) => nameOfRow(candidate) === name)
  expect(["pushState", "replaceState"].map((name) => [row(name)?.status, row(name)?.hamur])).toEqual([
    ["manual", "`useRouter` (`@hamur/adapter-svelte`)"],
    ["manual", "`useRouter` (`@hamur/adapter-svelte`)"],
  ])
  expect([row("updated")?.status, row("updated")?.hamur]).toEqual([
    "manual",
    "`useAppUpdate` (`@hamur/adapter-svelte`)",
  ])
})

test("a page that leaves its layouts names meta.parents", () => {
  const row = sveltekit.rows.find((candidate) => nameOfRow(candidate) === "src/routes/**/+page@*.svelte")
  expect(row?.hamur).toBe("`meta.parents`")
})

const route = (...files: string[]) => Object.fromEntries(files.map((path) => [path, ""]))

test("a page moves under app/pages with its folders, a group's own page becomes its index, and the root page is index", async () => {
  const dir = await tree(
    route(
      "src/routes/+page.svelte",
      "src/routes/docs/[...rest]/+page.svelte",
      "src/routes/shop/[[lang]]/+page.svelte",
      "src/routes/(app)/dashboard/+page.svelte",
      "src/routes/(app)/+page.svelte",
      "src/routes/a/(g)/+page.svelte",
      "src/routes/+layout.svelte",
    ),
  )
  const { changes } = await planApp(dir, sveltekit)
  expect(changes.map((change) => `${change.path} -> ${change.to}`)).toEqual([
    "src/routes/(app)/dashboard/+page.svelte -> app/pages/(app)/dashboard.svelte",
    "src/routes/+layout.svelte -> app/layouts/default.svelte",
    "src/routes/+page.svelte -> app/pages/index.svelte",
    "src/routes/a/(g)/+page.svelte -> app/pages/a/(g)/index.svelte",
    "src/routes/docs/[...rest]/+page.svelte -> app/pages/docs/[...rest].svelte",
    "src/routes/shop/[[lang]]/+page.svelte -> app/pages/shop/[[lang]].svelte",
  ])
})

test("a nested +layout.svelte is reported and not moved", async () => {
  const dir = await tree(route("src/routes/blog/+layout.svelte", "src/routes/blog/+page.svelte"))
  const { migration, changes } = await planApp(dir, sveltekit)
  expect(changes.map((change) => `${change.path} -> ${change.to}`)).toEqual([
    "src/routes/blog/+page.svelte -> app/pages/blog/index.svelte",
  ])
  expect(migration.uses.find((use) => use.path === "src/routes/blog/+layout.svelte")).toMatchObject({
    source: "src/routes/**/+layout.svelte",
    status: "manual",
    rewrite: false,
  })
})

test("a page beside a folder of pages, or of a layout, becomes the folder's index and the others keep their name", async () => {
  const dir = await tree(
    route(
      "src/routes/item/+page.svelte",
      "src/routes/item/[id]/+page.svelte",
      "src/routes/deep/+page.svelte",
      "src/routes/deep/a/b/+page.svelte",
      "src/routes/shop/+page.svelte",
      "src/routes/shop/+layout@.svelte",
      "src/routes/solo/+page.svelte",
      "src/routes/solo/+server.ts",
      "src/routes/(app)/team/+page.svelte",
      "src/routes/(app)/team/[id]/+page.svelte",
    ),
  )
  const { changes, migration } = await planApp(dir, sveltekit)
  expect(
    changes.filter((change) => change.path.endsWith("+page.svelte")).map((change) => `${change.path} -> ${change.to}`),
  ).toEqual([
    "src/routes/(app)/team/+page.svelte -> app/pages/(app)/team/index.svelte",
    "src/routes/(app)/team/[id]/+page.svelte -> app/pages/(app)/team/[id].svelte",
    "src/routes/deep/+page.svelte -> app/pages/deep/index.svelte",
    "src/routes/deep/a/b/+page.svelte -> app/pages/deep/a/b.svelte",
    "src/routes/item/+page.svelte -> app/pages/item/index.svelte",
    "src/routes/item/[id]/+page.svelte -> app/pages/item/[id].svelte",
    "src/routes/shop/+page.svelte -> app/pages/shop/index.svelte",
    "src/routes/solo/+page.svelte -> app/pages/solo.svelte",
  ])
  expect(
    migration.uses.find((use) => use.path === "src/routes/item/+page.svelte" && use.source.endsWith("+page.svelte")),
  ).toMatchObject({ hamur: "`app/pages/item/index.svelte`", rewrite: true })
})

test("a folder named index keeps its own segment, and a page whose index.svelte would wrap it is left", async () => {
  const alone = await planApp(await tree(route("src/routes/docs/index/+page.svelte")), sveltekit)
  expect(alone.changes.map((change) => change.to)).toEqual(["app/pages/docs/index/index.svelte"])
  const both = await planApp(
    await tree(route("src/routes/docs/+page.svelte", "src/routes/docs/index/+page.svelte")),
    sveltekit,
  )
  expect(both.changes.map((change) => change.to)).toEqual(["app/pages/docs/index/index.svelte"])
  expect(both.migration.uses.find((use) => use.path === "src/routes/docs/+page.svelte")).toMatchObject({
    rewrite: false,
  })
})

test("an import of $lib, and of an adapter in svelte.config.js, is a row of the table and not unknown", async () => {
  const dir = await tree({
    "svelte.config.js":
      'import adapter from "@sveltejs/adapter-vercel";\nimport { vitePreprocess } from "@sveltejs/vite-plugin-svelte";\n\nexport default { preprocess: vitePreprocess(), kit: { adapter: adapter() } };\n',
    "src/routes/+page.svelte":
      '<script lang="ts">\n  import { page_size } from "$lib/constants";\n  import Card from "$lib/components/Card.svelte";\n  import { base } from "$lib";\n</script>\n\n<Card n={page_size} {base} />\n',
  })
  const { migration } = await planApp(dir, sveltekit)
  const sources = (use: { path: string }) => use.path === "svelte.config.js" || use.path === "src/routes/+page.svelte"
  expect(migration.uses.filter((use) => sources(use) && use.note === "not in the migration table")).toEqual([])
  expect(migration.uses.find((use) => use.path === "src/routes/+page.svelte" && use.source === "$lib")).toMatchObject({
    hamur: "`#app/lib/…`",
    status: "manual",
    lines: [2, 3, 4],
  })
  expect(
    migration.uses.find((use) => use.path === "svelte.config.js" && use.source === "@sveltejs/adapter-vercel"),
  ).toMatchObject({ hamur: "`preset`", status: "manual" })
  expect(
    migration.uses.find((use) => use.path === "svelte.config.js" && use.source === "@sveltejs/vite-plugin-svelte"),
  ).toMatchObject({ status: "none", note: "remove it; the Svelte adapter compiles `.svelte` files" })
})

test("a load reading only params becomes a GET handler the page names in reads, and the file stays", async () => {
  const dir = await tree({
    "src/routes/blog/[slug]/+page.server.ts":
      'import { db } from "../../../db.ts";\n\nexport async function load({ params }) {\n  return { post: await db.get(params.slug) };\n}\n',
    "src/routes/blog/[slug]/+page.svelte":
      '<script lang="ts">\n  let { data } = $props();\n</script>\n\n<p>{data.post}</p>\n',
  })
  const { changes } = await planApp(dir, sveltekit)
  const written = Object.fromEntries(changes.map((change) => [change.to, change.after]))
  expect(Object.keys(written).sort()).toEqual([
    "app/pages/blog/[slug].svelte",
    "server/index.ts",
    "server/pages/blog/[slug].ts",
  ])
  expect(written["app/pages/blog/[slug].svelte"]).toBe(
    '<script module lang="ts">\n  import { loadBlogSlug } from "#server";\n  import { param, read } from "@hamur/adapter-svelte";\n\n  export const reads = { blogSlug: read(loadBlogSlug, { params: { slug: param("slug") } }) };\n</script>\n\n<script lang="ts">\n  let { data } = $props();\n</script>\n\n<p>{data.post}</p>\n',
  )
  expect(written["server/pages/blog/[slug].ts"]).toBe(
    'import { defineHandler } from "hamur/server";\nimport { db } from "../../../src/db.ts";\n\nasync function load({ params }) {\n  return { post: await db.get(params.slug) };\n}\n\nexport const loadBlogSlug = defineHandler({ method: "GET", handler: load });\n',
  )
  expect(written["server/index.ts"]).toBe('export { loadBlogSlug } from "./pages/blog/[slug].ts";\n')
  expect(changes.some((change) => change.path === "src/routes/blog/[slug]/+page.server.ts")).toBe(false)
})

test("a universal load says it runs on the server now, and one of the browser or with a relative fetch is left", async () => {
  const page = "<p>a</p>\n"
  const dir = await tree({
    "src/routes/a/+page.ts": "export const load = ({ params }) => {\n  return { id: params.id };\n};\n",
    "src/routes/a/+page.svelte": page,
    "src/routes/b/+page.ts": 'export const load = () => {\n  return { theme: localStorage.getItem("theme") };\n};\n',
    "src/routes/b/+page.svelte": page,
    "src/routes/c/+page.ts":
      'export const load = async () => {\n  return { c: await (await fetch("/api/c")).json() };\n};\n',
    "src/routes/c/+page.svelte": page,
    "src/routes/d/+page.ts":
      'export const load = async () => {\n  return { d: await (await fetch("https://example.com/d")).json() };\n};\n',
    "src/routes/d/+page.svelte": page,
    "src/routes/e/+page.server.ts": "export const load = () => {\n  return { e: 1 };\n};\n",
    "src/routes/e/+page.svelte": page,
  })
  const { migration, changes } = await planApp(dir, sveltekit)
  const notes = Object.fromEntries(
    migration.uses.filter((use) => /\+page\.(?:server\.)?ts$/.test(use.path)).map((use) => [use.path, use.note]),
  )
  const onServer =
    "its body is a handler now, which runs on the server also after a link and has an address of its own: check what it answers to a caller that is not the page"
  expect(notes["src/routes/a/+page.ts"]).toEndWith(`; ${onServer}`)
  expect(notes["src/routes/b/+page.ts"]).toBe(
    "it uses an API of the browser; read that data in the page with `useAsyncData` and `server: false`",
  )
  expect(notes["src/routes/c/+page.ts"]).toBe(
    "it fetches an address that is not written as an absolute one, and a relative one has no origin on the server; write the handler by hand",
  )
  expect(notes["src/routes/d/+page.ts"]).toEndWith(`; ${onServer}`)
  expect(notes["src/routes/e/+page.server.ts"]).toEndWith(
    "; its body is a handler now, which has an address of its own: check what it answers to a caller that is not the page",
  )
  expect(changes.map((change) => change.to).filter((to) => to.startsWith("server/pages/"))).toEqual([
    "server/pages/a.ts",
    "server/pages/d.ts",
    "server/pages/e.ts",
  ])
})

test.each([
  ['import { read } from "./mine"', "the page imports read from ./mine"],
  ["const param = 1", "the page has a param of its own"],
  ["const reads = []", "the page has a reads of its own"],
])("a page with %j keeps its load", async (own, reason) => {
  const dir = await tree({
    "src/routes/a/[id]/+page.server.ts": "export const load = ({ params }) => {\n  return { id: params.id };\n};\n",
    "src/routes/a/[id]/+page.svelte": `<script>\n  ${own}\n</script>\n\n<p>a</p>\n`,
  })
  const { migration, changes } = await planApp(dir, sveltekit)
  expect(migration.uses.find((use) => use.path.endsWith("+page.server.ts"))?.note).toStartWith(reason)
  expect(changes.some((change) => change.to.startsWith("server/"))).toBe(false)
})

test.each([
  'const url = "/api/x";\n  return { a: await fetch(url) };',
  'return { a: await fetch(params.a ? "/a" : "/b") };',
  "const get = fetch;\n  return { a: await get(params.a) };",
])("a universal load with %j is left", async (body) => {
  const dir = await tree({
    "src/routes/a/+page.ts": `export const load = async ({ params }) => {\n  ${body}\n};\n`,
    "src/routes/a/+page.svelte": "<p>a</p>\n",
  })
  const { migration, changes } = await planApp(dir, sveltekit)
  expect(migration.uses.find((use) => use.path === "src/routes/a/+page.ts")?.note).toStartWith("it fetches an address")
  expect(changes.some((change) => change.to.startsWith("server/"))).toBe(false)
})

test("the page of a group at the root says where its data is", async () => {
  const dir = await tree({
    "src/routes/(home)/+page.server.ts": "export const load = () => {\n  return { a: 1 };\n};\n",
    "src/routes/(home)/+page.svelte": "<script>\n  let { data } = $props();\n</script>\n\n<p>{data.a}</p>\n",
  })
  const { migration } = await planApp(dir, sveltekit)
  expect(migration.uses.find((use) => use.path === "src/routes/(home)/+page.svelte")?.note).toBe(
    "a group's own page is its `index`; `data` of `$props()` is read with `useData(reads)`, as `data.value.<name>`; move it by hand",
  )
})

test("a load with no page to name its handler, or that reads a rest param, is left with its reason", async () => {
  const dir = await tree({
    "src/routes/a/+page.server.ts": "export const load = async () => {\n  return { a: 1 };\n};\n",
    "src/routes/d/[...path]/+page.server.ts":
      "export const load = async ({ params }) => {\n  return { path: params.path };\n};\n",
    "src/routes/d/[...path]/+page.svelte": "<p>d</p>\n",
  })
  const { migration, changes } = await planApp(dir, sveltekit)
  expect(changes.filter((change) => change.to.startsWith("server/"))).toEqual([])
  expect(
    migration.uses
      .filter((use) => use.source === "src/routes/**/+page.server.*")
      .map((use) => `${use.path}: ${use.note}`),
  ).toEqual([
    "src/routes/a/+page.server.ts: its page `src/routes/a/+page.svelte` is not read; write the handler and the `reads` of the page by hand",
    "src/routes/d/[...path]/+page.server.ts: `[...path]` is one string there and a list in Hamur; write the handler and the `reads` of the page by hand",
  ])
})

test("a load that reads more than params, or uses a name of @sveltejs/kit, is left with its reason", async () => {
  const dir = await tree({
    "src/routes/a/+page.server.ts":
      "export const load = async ({ params, cookies }) => {\n  return { id: params.id, c: cookies.get('x') };\n};\n",
    "src/routes/b/+page.server.ts":
      'import { error, json } from "@sveltejs/kit";\n\nexport const load = ({ params }) => {\n  if (!params.id) error(404);\n  return {};\n};\n',
    "src/routes/c/+page.server.ts": "export const actions = {};\n",
  })
  const { migration, changes } = await planApp(dir, sveltekit)
  expect(changes).toEqual([])
  const notes = migration.uses
    .filter((use) => use.source === "src/routes/**/+page.server.*")
    .map((use) => `${use.path}: ${use.note}`)
  expect(notes).toEqual([
    "src/routes/a/+page.server.ts: reads `cookies` of the event; read the request from `event` in a handler by hand",
    "src/routes/b/+page.server.ts: uses `error` of `@sveltejs/kit`; move it to a handler by hand",
    "src/routes/c/+page.server.ts: has no `load`; its other exports have rows of their own",
  ])
})

test("+server.ts becomes one raw handler for each method, with the route of its folder", async () => {
  const dir = await tree({
    "src/routes/api/items/[id]/+server.ts":
      'import { json } from "@sveltejs/kit";\n\nexport const GET = ({ params }) => {\n  return json({ id: params.id });\n};\n\nexport async function DELETE({ params, request }) {\n  return new Response(params.id + request.method);\n}\n',
    "src/routes/files/[...path]/+server.ts":
      "export const GET = ({ params }) => {\n  return new Response(String(params.path));\n};\n",
    "src/routes/maybe/[[x]]/+server.ts": "export const GET = () => {\n  return new Response('x');\n};\n",
  })
  const { changes, migration } = await planApp(dir, sveltekit)
  const created = Object.fromEntries(changes.map((change) => [change.path, change.after]))
  expect(created["server/routes/api/items/[id].ts"]).toBe(
    [
      'import { defineHandler } from "hamur/server";',
      "",
      "const GET = ({ params }) => {",
      "  return Response.json({ id: params.id });",
      "};",
      "",
      "export const getApiItemsId = defineHandler({",
      '  route: "/api/items/:id",',
      '  method: "GET",',
      "  raw: true,",
      "  handler: (_, { event }) => GET({ params: event.params, url: event.url, request: event.request }),",
      "});",
      "",
      "async function DELETE({ params, request }) {",
      "  return new Response(params.id + request.method);",
      "}",
      "",
      "export const deleteApiItemsId = defineHandler({",
      '  route: "/api/items/:id",',
      '  method: "DELETE",',
      "  raw: true,",
      "  handler: (_, { event }) => DELETE({ params: event.params, url: event.url, request: event.request }),",
      "});",
      "",
    ].join("\n"),
  )
  expect(created["server/routes/files/[...path].ts"]).toContain('route: "/files/**:path"')
  expect(created["server/routes/maybe/[[x]].ts"]).toBeUndefined()
  expect(
    migration.uses.find(
      (use) => use.path === "src/routes/maybe/[[x]]/+server.ts" && use.source === "src/routes/**/+server.*",
    )?.note,
  ).toBe("the folder name is not a route Hamur can write; write `defineHandler({ route, raw: true })` by hand")
  expect(created["server/index.ts"]).toBe(
    'export { deleteApiItemsId } from "./routes/api/items/[id].ts";\nexport { getApiItemsId } from "./routes/api/items/[id].ts";\nexport { getFilesPath } from "./routes/files/[...path].ts";\n',
  )
})

test("goto of $app/navigation becomes navigateTo of the Svelte adapter, uses renamed", async () => {
  const dir = await tree({
    "src/routes/x/+page.svelte":
      '<script lang="ts">\n  import { goto } from "$app/navigation";\n\n  const go = () => goto("/y");\n</script>\n\n<button onclick={go}>Go</button>\n',
  })
  const { changes } = await planApp(dir, sveltekit)
  expect(changes.find((change) => change.to === "app/pages/x.svelte")?.after).toBe(
    '<script lang="ts">\n  import { navigateTo } from "@hamur/adapter-svelte";\n\n  const go = () => navigateTo("/y");\n</script>\n\n<button onclick={go}>Go</button>\n',
  )
})

test("the config of sveltekit({ … }) in vite.config.ts has the rows of its keys, and sveltekit() has none", async () => {
  const config = (options: string) =>
    `import adapter from "@sveltejs/adapter-node";\nimport { sveltekit } from "@sveltejs/kit/vite";\n\nexport default { plugins: [sveltekit(${options})] };\n`
  const keys = async (options: string) => {
    const { migration } = await planApp(await tree({ "vite.config.ts": config(options) }), sveltekit)
    return migration.uses
      .filter((use) => use.path === "vite.config.ts" && !use.source.startsWith("@") && !use.source.includes("*"))
      .map((use) => [use.source, use.hamur, use.status])
  }
  expect(await keys('{ adapter: adapter(), paths: { base: "/a" }, alias: {}, files: {} }')).toEqual([
    ["adapter", "`preset`", "manual"],
    ["alias", "`imports`", "manual"],
    ["files", "–", "none"],
    ["paths.base", "`app.baseURL`", "manual"],
  ])
  expect(await keys("")).toEqual([])
  expect(await keys("options")).toEqual([["sveltekit", "`defineConfig` (`hamur`)", "manual"]])
})

test("svelte.config.js is the config when both files are there", async () => {
  const dir = await tree({
    "svelte.config.js": 'export default { kit: { paths: { base: "/a" } } };\n',
    "vite.config.ts": 'export default { plugins: [sveltekit({ paths: { base: "/b" } })] };\n',
  })
  const { migration } = await planApp(dir, sveltekit)
  expect(migration.uses.filter((use) => use.source.endsWith("paths.base")).map((use) => use.path)).toEqual([
    "svelte.config.js",
  ])
})

test("a src/env.ts with no defineEnvVars is left", async () => {
  const dir = await tree({ "src/env.ts": "export const variables = make();\n" })
  const { migration, changes } = await planApp(dir, sveltekit)
  expect(changes).toEqual([])
  expect(migration.uses.find((use) => use.source === "src/env.ts")?.note).toBe(
    "exports no `variables` of `defineEnvVars`; write `app/env.ts` by hand",
  )
})

test("a load that is an arrow function with an expression for its body becomes a handler, and one made by a call is left", async () => {
  const dir = await tree({
    "src/routes/a/[id]/+page.server.ts": "export const load = ({ params }) => ({ id: params.id });\n",
    "src/routes/a/[id]/+page.svelte": "<p>a</p>\n",
    "src/routes/b/+page.server.ts": "export const load = make();\n",
    "src/routes/b/+page.svelte": "<p>b</p>\n",
  })
  const { changes, migration } = await planApp(dir, sveltekit)
  expect(changes.find((change) => change.to === "server/pages/a/[id].ts")?.after).toContain(
    'const load = ({ params }) => ({ id: params.id });\n\nexport const loadAId = defineHandler({ method: "GET", handler: load });\n',
  )
  expect(migration.uses.find((use) => use.path === "src/routes/b/+page.server.ts")?.note).toBe(
    "`load` is not a function written in place; move it to a handler by hand",
  )
})
