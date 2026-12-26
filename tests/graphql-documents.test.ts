import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { graphqlEntry } from "../packages/hamur/src/build/modules/server-entry.ts"
import { linkPackages, serveOutput, type ServedOutput } from "./utils/app.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const FIXTURE = join(import.meta.dir, "fixtures/graphql")
const roots: string[] = []

const OPERATIONS = `query Posts { posts { id title } }

query PostWithFragments($id: ID!) {
  post(id: $id) { ...B ...A }
}

fragment B on Post { title }
fragment A on Post { id }
`
const PAGE = `import { $graphql, read } from "hamur/app";
import { Posts } from "#hamur/graphql-operations";
const loadPosts = () => $graphql(Posts);
export const reads = { result: read(loadPosts) };
export default function Page() {
  return \`<main>\${Posts.documentId}</main>\`;
}
`

async function prepare(config: string, files: Record<string, string> = {}): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-graphql-documents-"))
  roots.push(root)
  await cp(FIXTURE, root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
  })
  await writeFile(join(root, "hamur.config.ts"), config)
  for (const [file, content] of Object.entries({ "app/graphql/posts.graphql": OPERATIONS, ...files })) {
    await mkdir(join(root, file, ".."), { recursive: true })
    await writeFile(join(root, file), content)
  }
  await linkPackages(root)
  return root
}

const sha256 = (text: string) => `sha256:${new Bun.CryptoHasher("sha256").update(text).digest("hex")}`
const POSTS_ID = sha256("query Posts {\n  posts {\n    id\n    title\n  }\n}")
const FRAGMENTS_ID = sha256(
  "query PostWithFragments($id: ID!) {\n  post(id: $id) {\n    ...B\n    ...A\n  }\n}\n\nfragment A on Post {\n  id\n}\n\nfragment B on Post {\n  title\n}",
)

const CONFIG = (graphql: string) =>
  `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", preset: "bun", server: { graphql: ${graphql} } }));\n`
const post = (origin: string, body: unknown) =>
  fetch(`${origin}/api/graphql`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/graphql-response+json" },
    body: JSON.stringify(body),
  })

async function outputText(root: string, dir: string): Promise<string> {
  let text = ""
  for (const file of new Bun.Glob("**/*").scanSync({ cwd: join(root, dir), dot: true }))
    text += await Bun.file(join(root, dir, file)).text()
  return text
}

let any: { root: string; served: ServedOutput }
let trusted: { root: string; served: ServedOutput }

beforeAll(async () => {
  const files = { "app/pages/index.js": PAGE }
  const anyRoot = await prepare(CONFIG("true"), files)
  await build(await createContext({ rootDir: anyRoot }))
  const trustedRoot = await prepare(CONFIG(`{ documents: "trusted" }`), files)
  await build(await createContext({ rootDir: trustedRoot }))
  any = { root: anyRoot, served: await serveOutput(anyRoot, "bun") }
  trusted = { root: trustedRoot, served: await serveOutput(trustedRoot, "bun") }
}, 120_000)

afterAll(async () => {
  await Promise.all([any?.served.stop(), trusted?.served.stop()])
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

test("each operation's documentId is the SHA-256 of its canonical print with its fragments sorted by name", async () => {
  const hamur = await createContext({ rootDir: await prepare(CONFIG("true")) })
  const operations = hamur.graphql!.operations!
  expect(operations.map(({ name, kind, file, documentId }) => ({ name, kind, file, documentId }))).toEqual([
    { name: "Posts", kind: "query", file: "app/graphql/posts.graphql", documentId: POSTS_ID },
    { name: "PostWithFragments", kind: "query", file: "app/graphql/posts.graphql", documentId: FRAGMENTS_ID },
  ])
  const fragments = operations[1]!.document.definitions.map((definition) =>
    definition.kind === "FragmentDefinition" ? definition.name.value : definition.kind,
  )
  expect(fragments).toEqual(["OperationDefinition", "A", "B"])
})

test("#hamur/graphql-operations carries ids without document text; #hamur/graphql-documents is server only", async () => {
  const hamur = await createContext({ rootDir: await prepare(CONFIG("true")) })
  for (const target of ["client", "server"] as const) {
    const source = await hamur.vfs.source("#hamur/graphql-operations", target)
    expect(source).toContain(
      `export const Posts = { documentId: ${JSON.stringify(POSTS_ID)}, operationName: "Posts", kind: "query" };`,
    )
    expect(source).toContain('setGraphQLEndpoint("/api/graphql");')
    expect(source).not.toContain("posts {")
    expect(source).not.toContain("OperationDefinition")
  }
  expect(await hamur.vfs.source("#hamur/graphql-documents", "client")).toBe("export default null;\n")
  const documents = await hamur.vfs.source("#hamur/graphql-documents", "server")
  expect(documents).toContain(`${JSON.stringify(FRAGMENTS_ID)}: { document: {"kind":"Document"`)
  expect(documents).toContain("depth: 2, aliases: 0 }")
})

test("fragments are shared across files, and an id covers only the fragments its operation spreads", async () => {
  const files = {
    "app/graphql/fragments.graphql":
      "fragment A on Post { id }\n\nfragment B on Post { title }\n\nfragment Other on Post { title }\n",
    "app/graphql/posts.graphql":
      "query PostWithFragments($id: ID!) {\n  post(id: $id) { ...B ...A }\n}\n\nquery Others { posts { ...Other } }\n",
  }
  const first = await createContext({ rootDir: await prepare(CONFIG("true"), files) })
  const [fragmented, others] = first.graphql!.operations!
  expect(fragmented!.documentId).toBe(FRAGMENTS_ID)
  expect(fragmented!.file).toBe("app/graphql/posts.graphql")

  const changed = {
    ...files,
    "app/graphql/fragments.graphql": files["app/graphql/fragments.graphql"].replace(
      "fragment Other on Post { title }",
      "fragment Other on Post { id title }",
    ),
  }
  const second = await createContext({ rootDir: await prepare(CONFIG("true"), changed) })
  const [same, other] = second.graphql!.operations!
  expect(same!.documentId).toBe(FRAGMENTS_ID)
  expect(other!.documentId).not.toBe(others!.documentId)
})

test("schema errors and operation errors are reported as two blocks, in a build and in the dev overlay", async () => {
  const files = {
    "server/graphql/bad.graphql": "type Broken {\n",
    "app/graphql/posts.graphql": "query Posts { posts { id }\n",
  }
  const blocks =
    /^The GraphQL schema has 1 error:\nserver\/graphql\/bad\.graphql:2:1 Syntax Error: [^\n]+\n\nThe GraphQL operations have 1 error:\napp\/graphql\/posts\.graphql:2:1 Syntax Error: /
  const root = await prepare(CONFIG("true"), files)
  await expect(createContext({ rootDir: root })).rejects.toThrow(blocks)
  const dev = await createContext({ rootDir: root, dev: true })
  const middleware = await dev.vfs.source("#hamur/server-middleware", "server")
  expect(JSON.parse(/new Error\(("(?:[^"\\]|\\.)*")\)/.exec(middleware)![1]!)).toMatch(blocks)

  const operationsOnly = await prepare(CONFIG("true"), { "app/graphql/posts.graphql": "{ posts { id } }\n" })
  const error = await createContext({ rootDir: operationsOnly }).catch((caught: Error) => caught)
  expect((error as Error).message).toBe(
    "The GraphQL operations have 1 error:\napp/graphql/posts.graphql:1:1 An operation in app/graphql needs a name.",
  )
})

test("an operation exported under a reserved word keeps its name", async () => {
  const names = ["delete", "eval", "arguments", "setGraphQLEndpoint"]
  const hamur = await createContext({
    rootDir: await prepare(CONFIG("true"), {
      "app/graphql/posts.graphql": names.map((name) => `query ${name} { posts { id } }\n`).join(""),
    }),
  })
  const source = (await hamur.vfs.source("#hamur/graphql-operations", "client"))!
  for (const name of names) {
    expect(source).toContain(`const operation$${name} = {`)
    expect(source).toContain(`operation$${name} as ${name}`)
  }
  expect(() => new Bun.Transpiler({ loader: "js" }).transformSync(source)).not.toThrow()
})

test("operation errors fail the build with file, line and column", async () => {
  const cases: Array<[files: Record<string, string>, error: RegExp | string, config?: string]> = [
    [
      { "app/graphql/posts.graphql": "query Posts { posts { id }\n" },
      /app\/graphql\/posts\.graphql:2:1 Syntax Error: /,
    ],
    [
      { "app/graphql/posts.graphql": "{ posts { id } }\n" },
      "app/graphql/posts.graphql:1:1 An operation in app/graphql needs a name.",
    ],
    [
      { "app/graphql/posts.graphql": "query Posts {\n  posts { titel }\n}\n" },
      'app/graphql/posts.graphql:2:11 Cannot query field "titel" on type "Post". Did you mean "title"?',
    ],
    [
      {
        "app/graphql/a.graphql": "query Posts { posts { id } }\n",
        "app/graphql/posts.graphql": "query Other { posts { id } }\n\nquery Posts { posts { title } }\n",
      },
      'app/graphql/posts.graphql:3:1 The operation name "Posts" is also used at app/graphql/a.graphql:1:1; names are unique across app/graphql.',
    ],
    [
      { "app/graphql/posts.graphql": "query Deep { posts { id } }\n" },
      "app/graphql/posts.graphql:1:1 Operation depth of 2 exceeds the limit of 1.",
      "{ limits: { depth: 1 } }",
    ],
    [
      { "app/graphql/posts.graphql": "query Many($n: Int = 500) { posts(first: $n) { id } }\n" },
      "app/graphql/posts.graphql:1:1 Operation cost of 501 exceeds the limit of 100.",
      `{ limits: { cost: 100 }, cost: { "Post.id": 1 } }`,
    ],
    [
      {
        "app/graphql/a.graphql": "fragment Title on Post { title }\n",
        "app/graphql/posts.graphql": "query Posts { posts { ...Title } }\n\nfragment Title on Post { id }\n",
      },
      'app/graphql/posts.graphql:3:1 The fragment name "Title" is also used at app/graphql/a.graphql:1:1; fragment names are shared across app/graphql.',
    ],
    [
      {
        "app/graphql/a.graphql": "fragment Unused on Post { title }\n",
        "app/graphql/posts.graphql": "query Posts { posts { id } }\n",
      },
      'app/graphql/a.graphql:1:1 Fragment "Unused" is never used.',
    ],
    [
      {
        "app/graphql/a.graphql": "fragment Bad on Post { titel }\n",
        "app/graphql/posts.graphql": "\n\nquery Posts { posts { ...Bad } }\n",
      },
      'app/graphql/a.graphql:1:24 Cannot query field "titel" on type "Post".',
    ],
  ]
  for (const [files, error, config = "true"] of cases) {
    const root = await prepare(CONFIG(config), files)
    await expect(createContext({ rootDir: root }), JSON.stringify(files)).rejects.toThrow(error)
  }
})

test("a built app answers a documentId, refuses an unknown one, and $graphql runs in process during SSR", async () => {
  const known = await post(any.served.origin, { documentId: POSTS_ID })
  expect(await known.json()).toEqual({ data: { posts: [{ id: "1", title: "Hello" }] } })
  const variables = await post(any.served.origin, { documentId: FRAGMENTS_ID, variables: { id: "7" } })
  expect(await variables.json()).toEqual({ data: { post: { title: "Hello", id: "7" } } })

  const unknown = await post(any.served.origin, { documentId: "sha256:nope" })
  expect(unknown.status).toBe(400)
  expect(((await unknown.json()) as { errors: { extensions: { code: string } }[] }).errors[0]!.extensions.code).toBe(
    "PERSISTED_DOCUMENT_NOT_FOUND",
  )

  const query = await post(any.served.origin, { query: "{ posts { id } }" })
  expect(await query.json()).toEqual({ data: { posts: [{ id: "1" }] } })

  const home = await (await fetch(any.served.origin)).text()
  const payload = JSON.parse(
    home.match(/<script type="application\/json" id="__hamur_payload">([\s\S]*?)<\/script>/)![1]!,
  ) as { reads: unknown }
  expect(payload.reads).toMatchObject({ index: { result: { data: { posts: [{ id: "1", title: "Hello" }] } } } })
  expect(home).toContain(`<main>${POSTS_ID}</main>`)

  const client = await outputText(any.root, ".output/public")
  expect(client).toContain(POSTS_ID)
  expect(client).not.toContain("posts {")
})

test('documents: "trusted" answers a query with PERSISTED_DOCUMENT_REQUIRED and its server has no parser', async () => {
  const query = await post(trusted.served.origin, { query: "{ posts { id } }" })
  expect(query.status).toBe(400)
  expect(((await query.json()) as { errors: { extensions: { code: string } }[] }).errors[0]!.extensions.code).toBe(
    "PERSISTED_DOCUMENT_REQUIRED",
  )
  const known = await post(trusted.served.origin, { documentId: POSTS_ID })
  expect(await known.json()).toEqual({ data: { posts: [{ id: "1", title: "Hello" }] } })

  const server = await outputText(trusted.root, ".output/server")
  expect(server).toContain("createTrustedGraphQL")
  expect(server).not.toContain("Syntax Error")
  expect(server).not.toContain("Too many validation errors")
  expect(await outputText(any.root, ".output/server")).toContain("Syntax Error")
})

test('hamur dev with documents: "trusted" still imports the parser and validation', async () => {
  const root = await prepare(CONFIG(`{ documents: "trusted" }`))
  const dev = graphqlEntry(await createContext({ rootDir: root, dev: true }))
  expect(dev.option.join()).toContain("parse: graphqlParse, validate: graphqlValidate")
  const built = graphqlEntry(await createContext({ rootDir: root }))
  expect(built.option.join()).not.toContain("graphqlParse")
  expect(built.imports.join("\n")).not.toContain("parser.ts")
  expect(built.option.join()).toContain("documents: graphqlDocuments")
})
