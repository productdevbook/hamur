import { afterEach, describe, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { createContext, rescanSources, type HamurContext } from "./context.ts"
import { chainSignatures, withoutAddress } from "./functions.ts"
import { entriesHandlers, entriesOf } from "./page-entries.ts"
import { entryQueryNames, pageReadsChanged } from "./page-reads.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
const contexts: HamurContext[] = []
afterEach(async () => {
  await Promise.all(contexts.splice(0).map((hamur) => hamur.hooks.callHook("close")))
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const SERVER = {
  "server/posts.ts": `import { defineHandler } from "hamur/server";
export const getPost = defineHandler({ method: "GET", handler: () => ({ title: "A" }) });
export const listParams = defineHandler({ method: "GET", handler: () => [{ id: "a" }] });
export const listRouted = defineHandler({ method: "GET", route: "/api/params", handler: () => [{ id: "a" }] });
export const listRaw = defineHandler({ method: "GET", route: "/raw", raw: true, handler: () => new Response("[]") });
export const ticks = defineHandler({ live: true, async *handler() { yield 1; } });
`,
  "server/index.ts": 'export { getPost, listParams, listRaw, listRouted, ticks } from "./posts.ts";\n',
}
const POST = "app/pages/posts/[id].ts"

const page = (entries: string, more = "") => `import { param, read, searchParam } from "hamur/app";
import { getPost, listParams, listRouted, ticks } from "#server";
export const entries = ${entries};
${more}
export default () => "page";
`

async function appOf(files: Record<string, string>) {
  const app = await createApp(
    { ...SERVER, ...files },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake" }));`,
  )
  apps.push(app)
  return app
}

async function context(files: Record<string, string>) {
  const app = await appOf(files)
  const hamur = await createContext({ rootDir: app.root })
  contexts.push(hamur)
  return { app, hamur }
}

const recordOf = (hamur: HamurContext, path: string) =>
  hamur.routes.flatMap((route) => [route, ...route.children]).find((route) => route.path === path)!
const idOf = (name: string) => new Bun.CryptoHasher("sha256").update(`#server#${name}`).digest("hex").slice(0, 16)

async function failure(files: Record<string, string>): Promise<string> {
  const app = await appOf(files)
  try {
    contexts.push(await createContext({ rootDir: app.root }))
  } catch (error) {
    return (error as Error).message.replace(/; see \S+$/, "")
  }
  throw new Error("the scan did not fail")
}

describe("what the scan reads", () => {
  test("a list, a handler and meta.dynamicParams of the page", async () => {
    const { hamur } = await context({
      [POST]: page("listParams", "export const meta = { dynamicParams: false };"),
      "app/pages/tags/[tag].ts": page('[{ tag: "x" }]'),
      "app/pages/about.ts": 'export default () => "about";',
    })
    const post = recordOf(hamur, "/posts/:id")
    expect(entriesOf(post)).toEqual({
      handler: { file: join(hamur.options.serverDir, "posts.ts"), exported: "listParams" },
    })
    expect(post).toMatchObject({ entries: true, fixedParams: true, refusalNeeds: [] })
    const tag = recordOf(hamur, "/tags/:tag")
    expect(entriesOf(tag)).toEqual({ list: [{ tag: "x" }] })
    expect(tag.entries).toBe(true)
    expect(tag).not.toHaveProperty("fixedParams")
    expect(entriesOf(recordOf(hamur, "/about"))).toBeUndefined()
  }, 60_000)

  test("the query keys an entry may list are those of the reads of the chain and of the layout the page renders in", async () => {
    const reads = (key: string) => `export const reads = { post: read(getPost, { q: searchParam("${key}") }) };`
    const { hamur } = await context({
      "app/layouts/default.ts": page("0", reads("lang")).replace("export const entries = 0;", ""),
      "app/layouts/wide.ts": page("0", reads("width")).replace("export const entries = 0;", ""),
      "app/pages/posts.ts": page("0", reads("sort")).replace("export const entries = 0;", ""),
      [POST]: page("[]", reads("page")),
      "app/pages/search.ts": page('[{ q: "a" }]', reads("q")),
    })
    expect(entryQueryNames(hamur, recordOf(hamur, "/posts/:id")).toSorted()).toEqual(["lang", "page", "sort"])
    expect(entriesOf(recordOf(hamur, "/search"))).toEqual({ list: [{ q: "a" }] })
  }, 60_000)

  test("in hamur dev an edit of the export asks for a new scan, which takes the old entries away", async () => {
    const { app, hamur } = await context({
      [POST]: page("listParams", "export const meta = { dynamicParams: false };"),
    })
    const file = join(app.root, POST)
    expect(await pageReadsChanged(hamur, [file])).toBe(false)
    await app.write(POST, page('[{ id: "b" }]'))
    expect(await pageReadsChanged(hamur, [file])).toBe(true)
    await rescanSources(hamur)
    const post = recordOf(hamur, "/posts/:id")
    expect(entriesOf(post)).toEqual({ list: [{ id: "b" }] })
    expect(post).not.toHaveProperty("fixedParams")
    expect(entriesHandlers(hamur).size).toBe(0)
    await app.write(POST, 'export default () => "page";')
    await rescanSources(hamur)
    expect(recordOf(hamur, "/posts/:id").entries).toBeFalsy()
  }, 60_000)
})

describe("a handler named by entries", () => {
  test("has no address, although the client output was not read yet, and its stub changes with the page", async () => {
    const { app, hamur } = await context({ [POST]: page("listParams") })
    expect([...entriesHandlers(hamur)]).toEqual([[idOf("listParams"), { name: "listParams", path: "/posts/:id" }]])
    expect(hamur.closedHandlers).toBeUndefined()
    expect([...withoutAddress(hamur)]).toEqual([idOf("listParams")])
    const table = (await hamur.vfs.source("#hamur/server-handlers", "server"))!
    expect(table).toContain(idOf("getPost"))
    expect(table).not.toContain(idOf("listParams"))
    const file = join(hamur.options.serverDir, "posts.ts")
    const before = (await chainSignatures(hamur)).get(file)
    await app.write(POST, page("[]"))
    await rescanSources(hamur)
    expect((await chainSignatures(hamur)).get(file)).not.toBe(before)
  }, 60_000)

  test("is in the route table of the server only, and the list of a page is in neither", async () => {
    const { hamur } = await context({
      [POST]: page("listParams"),
      "app/pages/tags/[tag].ts": page('[{ tag: "secret" }]'),
    })
    const client = await hamur.vfs.source("#hamur/routes", "client")
    const server = await hamur.vfs.source("#hamur/routes", "server")
    expect(client).not.toMatch(/entriesHandler|listParams|secret/)
    expect(server).toMatch(/entriesHandler: .*module\["listParams"\]/)
    expect(server).not.toContain("secret")
  }, 60_000)
})

describe("what fails", () => {
  const NO_ADDRESS = "the build calls entries and gives it no address. Write a second handler for it"
  const FIX = "Move the list to server/ and write: export const entries = listPostParams"

  test("a handler with a route, or that a page or a layout reads", async () => {
    expect(await failure({ [POST]: page("listRouted") })).toBe(
      `HAMUR_E1506 ${POST}:3: entries is listRouted, which has a route; ${NO_ADDRESS}`,
    )
    expect(await failure({ [POST]: page("listRaw").replace("ticks }", "listRaw }") })).toBe(
      `HAMUR_E1506 ${POST}:3: entries is listRaw, which has a route; ${NO_ADDRESS}`,
    )
    const reads = "export const reads = { post: read(listParams) };"
    expect(await failure({ [POST]: page("listParams", reads) })).toBe(
      `HAMUR_E1506 ${POST}:3: entries is listParams, which reads.post of ${POST} reads; ${NO_ADDRESS}`,
    )
    const layout = "app/layouts/default.ts"
    expect(
      await failure({
        [POST]: page("listParams"),
        [layout]: page("0", reads).replace("export const entries = 0;", ""),
      }),
    ).toBe(`HAMUR_E1506 ${POST}:3: entries is listParams, which reads.post of ${layout} reads; ${NO_ADDRESS}`)
  }, 60_000)

  test("a live handler, a name that is no handler and an import that is not #server", async () => {
    const form = (found: string) =>
      `HAMUR_E1506 ${POST}:3: entries must be a literal array or a handler imported from "#server"; it is ${found}. ${FIX}`
    expect(await failure({ [POST]: page("ticks") })).toBe(form("ticks, which is a live handler"))
    expect(await failure({ [POST]: page("gone").replace("ticks }", "gone }") })).toBe(form("gone, which is no handler"))
    expect(
      await failure({
        "app/params.ts": "export const listed = () => [];",
        [POST]: page("listed").replace(
          'import { getPost, listParams, listRouted, ticks } from "#server"',
          'import { listed } from "../../params.ts"',
        ),
      }),
    ).toBe(form('listed, imported from "../../params.ts"'))
  }, 60_000)

  test("entries in the page and in its load file, and in a slot page or a group layout", async () => {
    expect(
      await failure({ [POST]: page("[]"), "app/pages/posts/[id].load.ts": "export const entries = () => [];" }),
    ).toBe(`HAMUR_E1506 ${POST}:3: entries is also an export of app/pages/posts/[id].load.ts. Keep one of the two`)
    const board = { "app/pages/board.ts": 'export default () => "board";' }
    const side = "app/pages/board/@side/[id].ts"
    expect(
      await failure({ ...board, "app/pages/board/[id].ts": 'export default () => "item";', [side]: page("[]") }),
    ).toBe(
      `HAMUR_E1506 ${side}:3: entries is the list of a page with a URL of its own, and this is a page of a slot. Remove it`,
    )
    expect(
      await failure({ "app/pages/(shop).ts": page("[]"), "app/pages/(shop)/cart.ts": 'export default () => "cart";' }),
    ).toBe(
      "HAMUR_E1506 app/pages/(shop).ts:3: entries is the list of a page with a URL of its own, and this is a group layout. Remove it",
    )
  }, 60_000)

  test("a page with nothing to list, dynamicParams: false without entries, and a query key named as a param", async () => {
    expect(await failure({ "app/pages/about.ts": page("[]") })).toBe(
      "HAMUR_E1048 app/pages/about.ts exports entries, but /about has no params and none of its reads takes a searchParam",
    )
    expect(
      await failure({ [POST]: 'export const meta = { dynamicParams: false };\nexport default () => "page";' }),
    ).toBe(`HAMUR_E1073 ${POST} sets meta.dynamicParams: false, but has no entries to list its params`)
    expect(
      await failure({
        [POST]: page(
          "[]",
          'export const reads = { post: read(getPost, { id: param("id"), other: searchParam("id") }) };',
        ),
      }),
    ).toBe(
      `HAMUR_E1361 ${POST}: reads take param("id") and searchParam("id"), and an entry cannot tell them apart; rename the query key`,
    )
  }, 60_000)
})
