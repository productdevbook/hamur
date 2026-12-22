import { afterAll, beforeAll, expect, test } from "bun:test"
import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../../utils/app.ts"

const PAGE = "HAMUR_PAGE_MARKER_593"
const HEAVY = "HAMUR_HEAVY_MARKER_593"
const READ = "HAMUR_READ_MARKER_593"
const SIDE = "HAMUR_SIDE_MARKER_593"
const heavyModule = (root: string) =>
  Bun.write(
    join(root, "app/heavy.ts"),
    `export const HEAVY = ${JSON.stringify(`${HEAVY}${"x".repeat(200 * 1024)}`)};\n`,
  )
let app: Fixture

beforeAll(async () => {
  app = await buildFixture("server-only-pages-react", { prepare: heavyModule })
}, 120_000)
afterAll(() => app?.close())

async function filesHolding(dir: string, text: string): Promise<string[]> {
  const found: string[] = []
  for (const entry of await readdir(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const path = join(entry.parentPath, entry.name)
    if ((await readFile(path, "utf8")).includes(text)) found.push(path)
  }
  return found
}

test("the page, its 200 KB import, the function it reads and a side-effect import are in the server build only", async () => {
  for (const marker of [PAGE, HEAVY, READ, SIDE]) {
    expect(await filesHolding(join(app.root, ".output/public"), marker)).toEqual([])
    expect((await filesHolding(join(app.root, ".output/server"), marker)).length).toBeGreaterThan(0)
  }
})

test("the server renders the page inside hamur-component, the layout outside it", async () => {
  const html = await app.html("/terms")
  expect(html).toMatch(
    /<hamur-component name="page:terms" uid="[^"]+" data-hamur-page=""><article data-heavy="\d+"><h1>HAMUR_PAGE_MARKER_593<\/h1><p>HAMUR_READ_MARKER_593<\/p><\/article><\/hamur-component>/,
  )
  const button = html.indexOf('id="layout-count"')
  expect(button).toBeGreaterThan(-1)
  expect(button).toBeLessThan(html.indexOf("<hamur-component"))
})

test("a page importing node:fs and a side-effect module builds, and renders on the server", async () => {
  expect(await app.html("/disk")).toMatch(
    /<hamur-component name="page:disk" uid="[^"]+" data-hamur-page=""><h1>Disk found HAMUR_SIDE_MARKER_593<\/h1><\/hamur-component>/,
  )
})

test("each URL of a dynamic server-only page renders its own markup", async () => {
  expect(await app.html("/docs/a")).toMatch(
    /<hamur-component name="page:docs-slug" uid="[^"]+" data-hamur-page=""><h1>Doc a<\/h1><\/hamur-component>/,
  )
  expect(await app.html("/docs/b")).toContain("<h1>Doc b</h1></hamur-component>")
})

test("the page's document runs its route middleware, which a navigation fetches", async () => {
  const refused = await app.fetch("/members", { headers: { accept: "text/html" }, redirect: "manual" })
  expect(refused.status).toBe(302)
  expect(refused.headers.get("location")).toBe("/")
  const shown = await app.fetch("/members", { headers: { accept: "text/html", cookie: "session=1" } })
  expect(await shown.text()).toMatch(
    /<hamur-component name="page:members" uid="[^"]+" data-hamur-page=""><h1>Members only<\/h1><\/hamur-component>/,
  )
})

test("a server-only page is not a server-only component: the components endpoint does not render it", async () => {
  const response = await app.fetch(`/_hamur/components/${encodeURIComponent("page:members")}`)
  expect(response.status).toBe(404)
  expect(await response.text()).not.toContain("Members only")
})

test("a server-only MDX page's browser chunk holds its headings and toc and none of its code", async () => {
  expect(await app.html("/guide")).toContain("HAMUR_MDX_CODE_MARKER_2267")
  expect(await filesHolding(join(app.root, ".output/public"), "HAMUR_MDX_CODE_MARKER_2267")).toEqual([])
  const chunks = await filesHolding(join(app.root, ".output/public"), "Install it")
  expect(chunks.length).toBeGreaterThan(0)
  const text = await readFile(chunks[0]!, "utf8")
  expect(text).toContain("Run it")
  expect(text).toContain("install-it")
})
