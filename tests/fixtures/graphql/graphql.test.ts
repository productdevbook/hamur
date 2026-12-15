import { afterEach, expect, spyOn, test } from "bun:test"
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { build } from "../../../packages/hamur/src/build/build.ts"
import { createContext } from "../../../packages/hamur/src/build/context.ts"
import type { HamurConfig } from "../../../packages/hamur/src/config/types.ts"
import { addServerGraphQL, defineModule } from "../../../packages/hamur/src/kit/index.ts"
import { scanGraphQL } from "../../../packages/hamur/src/scan/graphql.ts"
import { linkPackages } from "../../utils/app.ts"
import { diagnostic } from "../../../packages/hamur/src/shared/diagnostics/index.ts"

const FIXTURE = import.meta.dir
const roots: string[] = []

async function copy(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-fixture-graphql-"))
  roots.push(root)
  await cp(FIXTURE, root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
  })
  await linkPackages(root)
  return root
}

const server = (graphql: unknown, extra: object = {}): HamurConfig => ({
  server: { graphql: graphql as true, ...extra },
})

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

test("scanGraphQL lists the files of server/graphql and app/graphql, sorted, without plain code", async () => {
  const files = await scanGraphQL({ serverDir: join(FIXTURE, "server"), srcDir: join(FIXTURE, "app") })
  expect(files).toEqual({
    schemaFiles: [join(FIXTURE, "server/graphql/posts.graphql")],
    resolverFiles: [join(FIXTURE, "server/graphql/posts.resolver.ts")],
    contextFile: join(FIXTURE, "server/graphql/context.ts"),
    operationFiles: [join(FIXTURE, "app/graphql/posts.graphql")],
  })
  expect(await scanGraphQL({ serverDir: join(FIXTURE, "nope"), srcDir: join(FIXTURE, "nope") })).toEqual({
    schemaFiles: [],
    resolverFiles: [],
    operationFiles: [],
  })
})

test("#hamur/graphql-schema holds the compact schema with descriptions only while introspection is on; the client gets null", async () => {
  const root = await copy()
  const on = await createContext({ rootDir: root })
  const compact = (await on.vfs.source("#hamur/graphql-schema", "server"))
    .replace(/^export default /, "")
    .replace(/;\n$/, "")
  const schema = JSON.parse(compact)
  expect(schema.v).toBe(1)
  expect(schema.roots).toEqual({ query: "Query" })
  expect(schema.types.map((type: { n: string }) => type.n)).toEqual(["Post", "Query"])
  expect(compact).toContain("A blog post.")
  expect(schema.types[1].f.map((field: { n: string }) => field.n)).toEqual(["posts", "post"])
  expect(await on.vfs.source("#hamur/graphql-schema", "client")).toBe("export default null;\n")

  const off = await createContext({ rootDir: root, overrides: server({ introspection: false }) })
  const source = await off.vfs.source("#hamur/graphql-schema", "server")
  expect(source).toContain('"posts"')
  expect(source).not.toContain("A blog post.")
})

test("#hamur/graphql-resolvers imports the resolver and context files lazily with paths relative to rootDir", async () => {
  const root = await copy()
  const hamur = await createContext({ rootDir: root })
  const source = await hamur.vfs.source("#hamur/graphql-resolvers", "server")
  expect(source).toContain(
    `file: "server/graphql/posts.resolver.ts", load: () => import(${JSON.stringify(join(root, "server/graphql/posts.resolver.ts"))})`,
  )
  expect(source).toContain(`context: () => import(${JSON.stringify(join(root, "server/graphql/context.ts"))})`)
  expect(source).not.toContain("helpers")
  expect(await hamur.vfs.source("#hamur/graphql-resolvers", "client")).toBe("export default null;\n")
})

test("a build with the feature on succeeds", async () => {
  const root = await copy()
  const hamur = await createContext({ rootDir: root })
  await build(hamur)
  expect(await Bun.file(join(root, ".output/server/index.mjs")).exists()).toBe(true)
})

const graphqlModule = (root: string) =>
  defineModule({
    meta: { name: "extra" },
    setup: () =>
      addServerGraphQL({ schema: join(root, "extra/schema.graphql"), resolvers: join(root, "extra/resolvers.ts") }),
  })

test("a module's schema and resolvers merge with the app's: its Query fields answer next to the app's", async () => {
  const root = await copy()
  await mkdir(join(root, "extra"))
  await writeFile(join(root, "extra/schema.graphql"), "type Note { text: String! }\ntype Query { notes: [Note!]! }\n")
  await writeFile(
    join(root, "extra/resolvers.ts"),
    `export default { Query: { notes: () => [{ text: "from the module" }] } };\n`,
  )
  const hamur = await createContext({ rootDir: root, overrides: { modules: [graphqlModule(root)] } })
  expect(hamur.graphql?.compact?.types.map((type) => type.n)).toEqual(["Post", "Query", "Note"])
  expect(await hamur.vfs.source("#hamur/graphql-resolvers", "server")).toContain(
    `file: "extra/resolvers.ts", load: () => import(${JSON.stringify(join(root, "extra/resolvers.ts"))})`,
  )
  await build(hamur)
  const server = await import(join(root, ".output/server/index.mjs"))
  const response = await server.default.fetch(
    new Request("http://localhost/api/graphql", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query: "{ notes { text } posts { title } }" }),
    }),
  )
  expect(await response.json()).toEqual({ data: { notes: [{ text: "from the module" }], posts: [{ title: "Hello" }] } })
})

test("a module type with the name of an app type fails the build, naming both files", async () => {
  const root = await copy()
  await mkdir(join(root, "extra"))
  await writeFile(join(root, "extra/schema.graphql"), "type Post { body: String }\ntype Query { posts: Int }\n")
  await writeFile(join(root, "extra/resolvers.ts"), "export default {};\n")
  const message = await createContext({ rootDir: root, overrides: { modules: [graphqlModule(root)] } }).then(
    () => "",
    (error: Error) => error.message,
  )
  expect(message).toContain('extra/schema.graphql: type "Post" is also defined in server/graphql/posts.graphql')
  expect(message).toContain('extra/schema.graphql: field "Query.posts" is also defined in server/graphql/posts.graphql')
})

test("schema errors fail the build with file, line and column", async () => {
  const root = await copy()
  await writeFile(join(root, "server/graphql/bad.graphql"), "type Broken {\n  id: ID!\n  }\n}\n")
  await expect(createContext({ rootDir: root })).rejects.toThrow(/server\/graphql\/bad\.graphql:4:1 Syntax Error: /)

  await rm(join(root, "server/graphql/bad.graphql"))
  await writeFile(join(root, "server/graphql/bad.graphql"), "type Thing { id: Unknown }\n")
  await expect(createContext({ rootDir: root })).rejects.toThrow(/server\/graphql\/bad\.graphql:1:\d+ /)
})

test("the subscription code is in the server bundle only when the schema has a subscription root", async () => {
  const marker = "Subscription field must return Async Iterable"
  const serverText = async (root: string) => {
    let text = ""
    for (const file of new Bun.Glob("**/*").scanSync({ cwd: join(root, ".output/server") }))
      text += await Bun.file(join(root, ".output/server", file)).text()
    return text
  }
  const root = await copy()
  await build(await createContext({ rootDir: root }))
  expect(await serverText(root)).not.toContain(marker)

  await writeFile(join(root, "server/graphql/events.graphql"), "type Subscription { tick: Int }\n")
  await writeFile(
    join(root, "server/graphql/events.resolver.ts"),
    "export default { Subscription: { tick: { subscribe: async function* () {} } } };\n",
  )
  const hamur = await createContext({ rootDir: root })
  expect(hamur.graphql?.compact?.roots).toEqual({ query: "Query", subscription: "Subscription" })
  await build(hamur)
  expect(await serverText(root)).toContain(marker)
})

test("a cost key that names no type or field fails the build", async () => {
  const root = await copy()
  await expect(createContext({ rootDir: root, overrides: server({ cost: { "Query.nope": 1 } }) })).rejects.toThrow(
    'server.graphql.cost key "Query.nope" names no field "nope" of type "Query"',
  )
  await expect(createContext({ rootDir: root, overrides: server({ cost: { Nothing: 1 } }) })).rejects.toThrow(
    'names no type "Nothing"',
  )
  await expect(
    createContext({ rootDir: root, overrides: server({ cost: { "Query.posts": 3, Post: 1 } }) }),
  ).resolves.toBeDefined()
})

test("a server route at the GraphQL path fails the build, for any method", async () => {
  const root = await copy()
  await writeFile(join(root, "server/index.ts"), `export { clash } from "./clash.ts";\n`)
  await writeFile(
    join(root, "server/clash.ts"),
    `import { defineHandler } from "hamur/server";\nexport const clash = defineHandler({ route: "/api/graphql", method: "POST", handler: () => 1 });\n`,
  )
  await expect(createContext({ rootDir: root })).rejects.toThrow(
    "server/clash.ts: the server route POST /api/graphql is the GraphQL endpoint",
  )
  await expect(createContext({ rootDir: root, overrides: server({ path: "/graphql" }) })).resolves.toBeDefined()
})

test("in dev a schema error is kept, not thrown, and every request answers 500 with it", async () => {
  const root = await copy()
  await writeFile(join(root, "server/graphql/bad.graphql"), "type Thing { id: Unknown }\n")
  const hamur = await createContext({ rootDir: root, dev: true })
  expect(hamur.graphql?.errors.length).toBe(1)
  expect(await hamur.vfs.source("#hamur/graphql-schema", "server")).toContain(
    'export const errors = ["server/graphql/bad.graphql',
  )
  expect(await hamur.vfs.source("#hamur/server-middleware", "server")).toContain("The GraphQL schema has 1 error")
  await rm(join(root, "server/graphql/bad.graphql"))
  const { refreshGraphQL } = await import("../../../packages/hamur/src/build/graphql.ts")
  await refreshGraphQL(hamur)
  expect(hamur.graphql?.errors).toEqual([])
  expect(await hamur.vfs.source("#hamur/server-middleware", "server")).not.toContain("GraphQL schema")
})

test("with server.graphql off nothing is scanned or emitted: the bundle holds no GraphQL, and the files warn", async () => {
  const root = await copy()
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const hamur = await createContext({ rootDir: root, overrides: server(false) })
    expect(hamur.graphql).toBeUndefined()
    expect(hamur.vfs.has("#hamur/graphql-schema")).toBe(false)
    expect(hamur.vfs.has("#hamur/graphql-resolvers")).toBe(false)
    expect(await hamur.vfs.source("#hamur/server-entry", "server")).not.toContain("graphql")
    await build(hamur)
    expect(warn).toHaveBeenCalledWith(
      "[hamur] " + diagnostic("HAMUR_W1192", "server/graphql has 1 .graphql file but server.graphql is off"),
    )
  } finally {
    warn.mockRestore()
  }
  const dir = join(root, ".output/server")
  const files = [...new Bun.Glob("**/*").scanSync({ cwd: dir, dot: true })]
  expect(files.length).toBeGreaterThan(0)
  for (const file of files) {
    const text = await Bun.file(join(dir, file)).text()
    for (const needle of [
      "createGraphQL",
      "graphql-response+json",
      "__schema",
      "graphql-schema",
      "posts.resolver",
      "A blog post.",
    ]) {
      expect({ file, needle, found: text.includes(needle) }).toEqual({ file, needle, found: false })
    }
  }
})

test("a broken schema while off breaks nothing: invalid .graphql files are not read", async () => {
  const root = await copy()
  await writeFile(join(root, "server/graphql/bad.graphql"), "type {{{\n")
  const hamur = await createContext({ rootDir: root, overrides: server(false) })
  expect(hamur.graphql).toBeUndefined()
})
