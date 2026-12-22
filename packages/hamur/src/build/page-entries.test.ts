import { afterEach, describe, expect, test } from "bun:test"
import { mkdir, symlink } from "node:fs/promises"
import { dirname, join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { ADAPTER_CONTRACT } from "../adapter/types.ts"
import { build } from "./build.ts"
import { createContext, rescanSources, type HamurContext } from "./context.ts"
import { splitInlineMap, withInlineMap, decodeInlineMap } from "../shared/sourcemap.ts"
import { entriesSteps } from "./entries-step.ts"
import { chainSignatures, entriesHandlers, withoutAddress } from "./functions.ts"
import { mdxStep } from "./mdx.ts"
import { paramsOf, readEntries } from "./entries.ts"
import { entriesOf } from "./page-entries.ts"
import { entryQueryNames, pageReadsChanged } from "./page-reads.ts"
import { createInspectStore, runChain, type ChainStep, type StepContext } from "./transform-chain.ts"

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

async function appOf(files: Record<string, string>, more = "") {
  const app = await createApp(
    { ...SERVER, ...files },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", ${more} }));`,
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

async function failure(files: Record<string, string>, more?: string): Promise<string> {
  const app = await appOf(files, more)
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
    expect(tag).not.toHaveProperty("refusalNeeds")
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

describe("the module of a page", () => {
  const LIST = '[{ id: "secret" }]'

  async function chainOf(files: Record<string, string>) {
    const { app, hamur } = await context(files)
    const path = join(app.root, POST)
    const { first, last } = entriesSteps(hamur)
    const ctx: StepContext = {
      id: path,
      path,
      namespace: "file",
      loader: "ts",
      target: "client",
      dev: true,
      rootDir: app.root,
    }
    const steps = [first, last].filter((step) => step.sees(path, "file", true))
    return { app, path, first, last, steps, ctx }
  }

  test("has no entries, nor has its source map or what hamur dev records of it", async () => {
    const source = page(LIST)
    const { path, steps, ctx } = await chainOf({ [POST]: source })
    expect(steps).toHaveLength(2)
    const content = withInlineMap(source, {
      version: 3,
      sources: [path],
      sourcesContent: [source],
      names: [],
      mappings: "AAAA",
    })
    const inspect = createInspectStore()
    const out = (await runChain(steps, content, ctx, undefined, inspect))!
    const { code, encoded } = splitInlineMap(out.code)
    expect(code).not.toMatch(/secret|entries/)
    expect(code).toContain('export default () => "page";')
    const [text] = decodeInlineMap(encoded!)!.sourcesContent!
    expect(text).not.toContain("secret")
    expect(text).toContain('export default () => "page";')
    expect(JSON.stringify([...inspect.values()])).not.toContain("secret")
  }, 60_000)

  test("loses them again where a compiler read the file itself", async () => {
    const source = page(LIST)
    const { first, last, ctx } = await chainOf({ [POST]: source })
    const compiler: ChainStep = {
      name: "compiler",
      files: /\.ts$/,
      sees: () => true,
      transform: () => `${source}// compiled`,
    }
    const inspect = createInspectStore()
    const out = (await runChain([first, compiler, last], source, ctx, undefined, inspect))!
    expect(out.code).not.toMatch(/secret|entries/)
    expect(out.code).toContain("// compiled")
    expect(JSON.stringify([...inspect.values()])).not.toContain("secret")
  }, 60_000)

  test("fails the build, naming the file, when the export or the list is still in it", async () => {
    const source = page(LIST)
    const { last, ctx } = await chainOf({ [POST]: source })
    const left = (code: string) =>
      runChain([last], code, ctx).then(
        () => "",
        (error: Error) => error.message,
      )
    const fix = "Write it as one statement of its own: export const entries = [ … ]"
    expect(await left(`const entries = ${LIST};\nexport { entries };\nexport default 1;`)).toContain(
      `HAMUR_E1506 ${POST}: entries cannot be taken out of the code of the page. ${fix}`,
    )
    expect(await left(`export const entries = ${LIST}, other = 1;\nexport default other;`)).toContain(
      `HAMUR_E1506 ${POST}: entries cannot be taken out of the code of the page. ${fix}`,
    )
    expect(await left(`const copy = [{ id: 'secret' }];\nexport default copy;`)).toContain(
      `HAMUR_E1506 ${POST}: entries is still in the code of the page once its export is taken out. ${fix}`,
    )
    const moved = 'export default () => {\n  const entries = [/* one */ { id: "secret", cacheKey: undefined }];\n};'
    expect(await left(moved)).toContain(`HAMUR_E1506 ${POST}: entries is still in the code of the page`)
    expect(await left('export default "entries";')).toBe("")
  }, 60_000)

  test("keeps an equal list the page shows under a name of its own", async () => {
    const shown = `const shown = [/* one */ { id: 'secret' as const }] as const;`
    const source = page(LIST, shown)
    const { steps, ctx } = await chainOf({ [POST]: source })
    const out = (await runChain(steps, source, ctx))!
    expect(out.code).toContain(shown)
    expect(out.code).not.toContain("entries")
  }, 60_000)

  test("with entries its file does not show fails the build, naming the file", async () => {
    const { steps, ctx } = await chainOf({ [POST]: 'export default () => "page"; // export const entries = []' })
    await expect(runChain(steps, page(LIST), ctx)).rejects.toThrow(
      `HAMUR_E1506 ${POST}: entries is in the module of the page, and the build finds none in the text of its file`,
    )
  }, 60_000)

  test("of any page is looked at, also of one whose entries came after the last scan, and no other file is", async () => {
    const plain = 'export default () => "page";'
    const { app, first, steps, ctx, path } = await chainOf({ [POST]: plain })
    await app.write(POST, page(LIST))
    expect((await runChain(steps, page(LIST), ctx))!.code).not.toContain("secret")
    expect(first.sees(join(path, "../../../params.ts"), "file", false)).toBe(false)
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

  test("a handler that an MCP endpoint, a JSON-RPC route or a GraphQL resolver hands on", async () => {
    const by = (listing: string) =>
      `HAMUR_E1506 ${POST}:3: entries is listParams, which ${listing} hands on; ${NO_ADDRESS}`
    const door = (name: string) => ({
      "server/index.ts": `${SERVER["server/index.ts"]}export { ${name} } from "./${name}.ts";\n`,
    })
    const endpoint = (name: string, from: string, body: string) => ({
      [POST]: page("listParams"),
      ...door(name),
      [`server/${name}.ts`]: `import { defineHandler } from "hamur/server";
${from}
export const ${name} = defineHandler({ route: "/${name}", ${body} });
`,
    })
    const MCP = "experimental: { mcp: true }"
    const named = 'import { listParams } from "./posts.ts";'
    for (const [from, tools] of [
      [named, "{ listParams }"],
      [named, "{ list: listParams }"],
      [named, "{ list: { handler: listParams } }"],
      ['import { listParams as all } from "./posts.ts";', "{ list: all }"],
      ['import * as posts from "./posts.ts";', "{ list: posts.listParams }"],
      ['import { listParams } from "./index.ts";', "{ listParams }"],
    ] as const)
      expect(await failure(endpoint("mcp", from, `mcp: { tools: ${tools} }`), MCP)).toBe(
        by("the MCP endpoint of server/mcp.ts"),
      )
    expect(await failure(endpoint("mcp", named, "mcp: { prompts: { listParams } }"), MCP)).toBe(
      by("the MCP endpoint of server/mcp.ts"),
    )
    const methods = `${named}\nconst methods = { list: listParams };`
    expect(await failure(endpoint("rpc", methods, "jsonRpc: { methods }"))).toBe(
      by("the JSON-RPC route of server/rpc.ts"),
    )
    const resolver = "server/graphql/posts.resolver.ts"
    expect(
      await failure(
        {
          [POST]: page("listParams"),
          "server/graphql/posts.graphql": "type Query { params: [String] }",
          [resolver]: 'import { listParams } from "#server";\nexport default { Query: { params: listParams } };',
        },
        "server: { graphql: true }",
      ),
    ).toBe(by(`a GraphQL resolver of ${resolver}`))
  }, 120_000)

  test("an endpoint that calls the handler, or names another, takes nothing from it", async () => {
    const { hamur } = await context({
      [POST]: page("listParams"),
      "server/index.ts": `${SERVER["server/index.ts"]}export { rpc } from "./rpc.ts";\n`,
      "server/rpc.ts": `import { defineHandler } from "hamur/server";
import { getPost, listParams } from "./posts.ts";
const second = defineHandler({ handler: () => listParams() });
export const rpc = defineHandler({ route: "/rpc", jsonRpc: { methods: { getPost, listParams: second } } });
`,
    })
    expect(entriesHandlers(hamur).size).toBe(1)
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

  test("entries in the page and in its load file", async () => {
    expect(
      await failure({ [POST]: page("[]"), "app/pages/posts/[id].load.ts": "export const entries = () => [];" }),
    ).toBe(`HAMUR_E1506 ${POST}:3: entries is also an export of app/pages/posts/[id].load.ts. Keep one of the two`)
  }, 60_000)

  test("entries in a slot page or a group layout", async () => {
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

describe("an .mdx page", () => {
  const MDX_FIXTURE = join(import.meta.dir, "../../../../tests/fixtures/mdx-core")
  const GUIDE = "app/pages/guide/[version].mdx"
  const LISTED = `export const entries = [
  // { version: "unlisted-param" },
  { version: "alpha-param" },

  { version: "beta-param" },
]`
  const READ =
    "entries is read by other code of the page, and the build keeps the list from the browser. Give what the page shows a name of its own"

  /** An app whose adapter compiles MDX for React and renders a page as the JSON of its elements. */
  async function mdxApp(files: Record<string, string>, more = "") {
    const app = await appOf({ "app/pages/index.ts": 'export default () => "home";', ...files }, more)
    await app.write(
      "node_modules/@hamur/adapter-fake/adapter.js",
      `export default { name: "fake", contract: ${ADAPTER_CONTRACT}, extensions: [".ts"], clientEntry: "@hamur/adapter-fake/client", serverEntry: "@hamur/adapter-fake/server", peers: [],
  markdownComponent: { module: () => ({ contents: "export default () => 'text';", extension: ".js" }) },
  mdx: { jsxImportSource: "react", componentType: "() => null", page: () => "export default (props) => JSON.stringify(MDXContent(props));" } };`,
    )
    await mkdir(join(app.root, "node_modules/@mdx-js"), { recursive: true })
    for (const name of ["@mdx-js/mdx", "react"])
      await symlink(dirname(Bun.resolveSync(name, MDX_FIXTURE)), join(app.root, "node_modules", name))
    return app
  }

  /** What the steps of the client build around `others` make of `file`, and the code each of `others` got. */
  async function compiled(files: Record<string, string>, file: string, compiler?: string) {
    const app = await mdxApp(files)
    const hamur = await createContext({ rootDir: app.root })
    contexts.push(hamur)
    const path = join(app.root, file)
    const source = await Bun.file(path).text()
    const { mdx, last } = entriesSteps(hamur)
    const received: string[] = []
    const other: ChainStep = {
      name: "other",
      files: /\.mdx$/,
      sees: () => true,
      transform(code) {
        received.push(code)
        return compiler === undefined ? undefined : { code: compiler, loader: "js" }
      },
    }
    const steps = [...(compiler === undefined ? [mdxStep(hamur, "client")] : []), mdx, other, last].filter((step) =>
      step.sees(path, "file", false),
    )
    const inspect = createInspectStore()
    const out = await runChain(
      steps,
      source,
      {
        id: path,
        path,
        namespace: "file",
        loader: "file",
        target: "client",
        dev: true,
        rootDir: app.root,
        source,
      },
      undefined,
      inspect,
    )
    return {
      code: out!.code,
      received,
      names: steps.map(({ name }) => name),
      recorded: JSON.stringify([...inspect.values()]),
    }
  }

  test("lists its paths with a literal or a handler, and no script or source map of the browser holds them", async () => {
    const app = await mdxApp(
      {
        [GUIDE]: `${LISTED}\n\n# Guide\n\nguide-page-marker {props.version}\n`,
        "app/pages/closed/[version].mdx":
          '---\nmeta: { dynamicParams: false, props: true }\n---\n\nimport { listVersions } from "#server"\n\nexport const entries = listVersions\n\n# Closed\n',
        "server/versions.ts":
          'import { defineHandler } from "hamur/server";\nexport const listVersions = defineHandler({ method: "GET", handler: () => [{ version: "gamma-param" }] });\n',
        "server/index.ts": 'export { listVersions } from "./versions.ts";\n',
      },
      'preset: "bun", logLevel: "silent", build: { sourcemap: { client: "linked" } }',
    )
    const hamur = await createContext({ rootDir: app.root })
    contexts.push(hamur)
    expect(entriesOf(recordOf(hamur, "/guide/:version"))).toEqual({
      list: [{ version: "alpha-param" }, { version: "beta-param" }],
    })
    expect(recordOf(hamur, "/closed/:version")).toMatchObject({ entries: true, fixedParams: true })
    await build(hamur)
    const dir = join(app.root, ".output/public")
    for (const path of ["guide/alpha-param", "guide/beta-param", "closed/gamma-param"])
      expect([path, await Bun.file(join(dir, path, "index.html")).exists()]).toEqual([path, true])
    const code = new Map<string, string>()
    for await (const file of new Bun.Glob("**/*.{js,mjs,map}").scan({ cwd: dir, dot: true }))
      code.set(file, await Bun.file(join(dir, file)).text())
    const holding = (text: RegExp) => [...code].flatMap(([file, content]) => (text.test(content) ? [file] : []))
    expect(holding(/guide-page-marker/).length).toBeGreaterThan(0)
    expect(holding(new RegExp(`unlisted-param|alpha-param|beta-param|gamma-param|${idOf("listVersions")}`))).toEqual([])
  }, 120_000)

  test("has no entries where the step after MDX's sees it, nor in what hamur dev records", async () => {
    const { code, received, names, recorded } = await compiled({ [GUIDE]: `${LISTED}\n\n# Guide\n` }, GUIDE)
    expect(names).toEqual(["hamur:mdx", "hamur:entries", "other", "hamur:entries-left"])
    expect(received).toHaveLength(1)
    for (const text of [received[0], code]) {
      expect(text).not.toMatch(/alpha-param|unlisted|\bentries\b/)
      expect(text).toContain("MDXContent")
    }
    expect(recorded).not.toMatch(/alpha-param|unlisted/)
  }, 60_000)

  test("loses them too where a transform of the app compiles the file", async () => {
    const { code, received, recorded } = await compiled(
      { [GUIDE]: `${LISTED}\n\n# Guide\n` },
      GUIDE,
      `/*@jsxRuntime automatic*/\n// unlisted-param\n${LISTED}\nexport default () => "compiled";`,
    )
    expect(received.map((text) => text.trim().split(/\s*\n\s*/))).toEqual([["export {};", "# Guide"]])
    expect(code).not.toMatch(/alpha-param|unlisted|\bentries\b/)
    expect(code).toContain("/*@jsxRuntime automatic*/")
    expect(code).toContain('"compiled"')
    expect(recorded).not.toMatch(/alpha-param|unlisted/)
  }, 60_000)

  test("whose text reads the list fails, naming the file", async () => {
    await expect(compiled({ [GUIDE]: `${LISTED}\n\n# {entries.length} versions\n` }, GUIDE)).rejects.toThrow(
      `HAMUR_E1506 ${GUIDE}: ${READ}`,
    )
  }, 60_000)

  test("keeps the same list where its frontmatter has it", async () => {
    const frontmatter = "---\nentries:\n  - version: alpha-param\n  - version: beta-param\n---\n"
    const { code } = await compiled({ [GUIDE]: `${frontmatter}\n${LISTED}\n\n# Guide\n` }, GUIDE)
    expect(code).toContain('export const frontmatter = {"entries":[{"version":"alpha-param"}')
    expect(code).not.toContain("export const entries")
  }, 60_000)

  test("may show the same list as text", async () => {
    const text = "[\\{ version: 'alpha-param' \\}, \\{ version: 'beta-param' \\}]"
    const { code } = await compiled({ [GUIDE]: `${LISTED}\n\n${text}\n` }, GUIDE)
    expect(code).toContain("[{ version: 'alpha-param' }, { version: 'beta-param' }]")
  }, 60_000)

  test("with nothing to list, or a load file whose key has the name of a param, fails the scan", async () => {
    const failed = async (files: Record<string, string>) =>
      createContext({ rootDir: (await mdxApp(files)).root }).then(
        () => "",
        (error: Error) => error.message,
      )
    expect(await failed({ "app/pages/about.mdx": `${LISTED}\n` })).toContain(
      "HAMUR_E1048 app/pages/about.mdx exports entries, but /about has no params and none of its reads takes a searchParam",
    )
    const load = GUIDE.replace(".mdx", ".load.ts")
    const keyed =
      'export const searchKeys = ["version"];\nexport const load = () => 1;\nexport const entries = () => [];\n'
    expect(await failed({ [GUIDE]: "# Guide\n", [load]: keyed })).toContain(
      `HAMUR_E1361 ${load}: "version" is a param of /guide/:version and a key of searchKeys`,
    )
  }, 60_000)

  test("lists a query only where a read of its layout takes that name", async () => {
    const read = async (files: Record<string, string>) => {
      const app = await mdxApp({
        [GUIDE]: 'export const entries = [{ version: "a", page: "2" }]\n\n# Guide\n',
        ...files,
      })
      const hamur = await createContext({ rootDir: app.root })
      contexts.push(hamur)
      const route = recordOf(hamur, "/guide/:version")
      return readEntries(
        { entries: entriesOf(route)!.list },
        { ...route, file: GUIDE, readNames: entryQueryNames(hamur, route) },
        paramsOf(route.path),
      )
    }
    const layout = (key: string) => ({
      "app/layouts/default.ts": `import { read, searchParam } from "hamur/app";
import { getPost } from "#server";
export const reads = { post: read(getPost, { q: searchParam("${key}") }) };
export default () => "layout";`,
    })
    await expect(read({})).rejects.toThrow(
      `HAMUR_E1407 entries of ${GUIDE} lists the query "page", but no read of the page or its layout takes searchParam("page")`,
    )
    await expect(read(layout("lang"))).rejects.toThrow(
      `HAMUR_E1405 entries of ${GUIDE} returned "page", which is neither a param of /guide/:version nor a searchParam of its reads (lang)`,
    )
    expect(await read(layout("page"))).toHaveLength(1)
  }, 60_000)

  test("is the only .mdx file that loses them: one that is imported keeps an export of that name", async () => {
    const part = "app/parts/list.mdx"
    const { code, names } = await compiled({ [part]: `${LISTED}\n\n# {entries.length} versions\n` }, part)
    expect(names).toEqual(["hamur:mdx", "other"])
    expect(code).toContain("export const entries = [")
    expect(code).toContain("alpha-param")
  }, 60_000)

  test("a .md page with dynamicParams: false has no entries to list its params", async () => {
    const page = "app/pages/guide/[version].md"
    const app = await mdxApp({ [page]: "---\nmeta: { dynamicParams: false }\n---\n\nexport const entries = []\n" })
    await expect(createContext({ rootDir: app.root })).rejects.toThrow(
      `HAMUR_E1073 ${page} sets meta.dynamicParams: false, but has no entries to list its params`,
    )
  }, 60_000)
})
