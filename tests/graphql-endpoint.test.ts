import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import {
  buildFixture,
  linkPackages,
  serveOutput,
  writeDoorFiles,
  type Fixture,
  type ServedOutput,
} from "./utils/app.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { stopProcess } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const FIXTURE = join(import.meta.dir, "fixtures/graphql")
const roots: string[] = []

const MUTATION = `
type Mutation { addPost(title: String!): Post! }
extend type Query { boom: String }
`
const RESOLVERS = `export default {
  Query: { boom: () => { throw new Error("secret detail"); } },
  Mutation: { addPost: (_p: unknown, { title }: { title: string }) => ({ id: "9", title }) },
};
`
const PLUGIN = `import { definePlugin } from "hamur/server";
export default definePlugin((server) => {
  const seen: string[] = [];
  server.hooks.hook("error", (error: unknown) => { seen.push(String((error as Error).message)); });
  (globalThis as any).__seen = seen;
});
`
const SEEN = `export default () => (globalThis as any).__seen;\n`
const GUARD = `export default (event) => {
  if (event.url.pathname.endsWith("/api/graphql") && !event.request.headers.get("authorization")) return new Response("no", { status: 401 });
};
`

async function prepare(config: string, extra: Record<string, string> = {}): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-graphql-endpoint-"))
  roots.push(root)
  await cp(FIXTURE, root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
  })
  await writeFile(join(root, "hamur.config.ts"), config)
  await writeFile(join(root, "server/graphql/extra.graphql"), MUTATION)
  await writeFile(join(root, "server/graphql/extra.resolver.ts"), RESOLVERS)
  await writeDoorFiles(root, { "plugin seen": PLUGIN, "/api/seen": SEEN, ...extra })
  await linkPackages(root)
  return root
}

async function serve(root: string): Promise<ServedOutput> {
  await build(await createContext({ rootDir: root }))
  return serveOutput(root, "bun")
}

const post = (origin: string, path: string, body: unknown, headers: Record<string, string> = {}) =>
  fetch(origin + path, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  })

const CONFIG = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", preset: "bun", server: { graphql: true } }));\n`
let served: ServedOutput
let guarded: ServedOutput
let prefixed: ServedOutput

beforeAll(async () => {
  served = await serve(await prepare(CONFIG))
  guarded = await serve(await prepare(CONFIG, { "middleware guard": GUARD }))
  prefixed = await serve(
    await prepare(
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", preset: "bun", app: { baseURL: "/base/" }, server: { graphql: true } }));\n`,
    ),
  )
}, 120_000)

afterAll(async () => {
  await Promise.all([served?.stop(), guarded?.stop(), prefixed?.stop()])
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

test("a built app answers a query, a mutation and a field error over HTTP", async () => {
  const query = await post(
    served.origin,
    "/api/graphql",
    { query: "{ posts { id title } }" },
    { accept: "application/graphql-response+json" },
  )
  expect(query.status).toBe(200)
  expect(query.headers.get("content-type")).toContain("application/graphql-response+json")
  expect(await query.json()).toEqual({ data: { posts: [{ id: "1", title: "Hello" }] } })

  const mutation = await post(served.origin, "/api/graphql", {
    query: 'mutation { addPost(title: "New") { id title } }',
  })
  expect(await mutation.json()).toEqual({ data: { addPost: { id: "9", title: "New" } } })

  const failing = await post(served.origin, "/api/graphql", { query: "{ boom }" })
  const body = (await failing.json()) as {
    data: unknown
    errors: { message: string; path: string[]; extensions: { code: string } }[]
  }
  expect(body.data).toEqual({ boom: null })
  expect(body.errors[0]!.path).toEqual(["boom"])
  expect(body.errors[0]!.extensions.code).toBe("INTERNAL_SERVER_ERROR")
  expect(JSON.stringify(body)).not.toContain("secret detail")
})

test("a masked resolver error reaches the error hook", async () => {
  await post(served.origin, "/api/graphql", { query: "{ boom }" })
  const seen = (await (await fetch(`${served.origin}/api/seen`)).json()) as string[]
  expect(seen).toContain("secret detail")
})

test("a server middleware answering 401 stops the endpoint", async () => {
  const denied = await post(guarded.origin, "/api/graphql", { query: "{ posts { id } }" })
  expect(denied.status).toBe(401)
  const allowed = await post(guarded.origin, "/api/graphql", { query: "{ posts { id } }" }, { authorization: "x" })
  expect(allowed.status).toBe(200)
})

test("the endpoint lives under app.baseURL", async () => {
  const hit = await post(prefixed.origin, "/base/api/graphql", { query: "{ posts { id } }" })
  expect(await hit.json()).toEqual({ data: { posts: [{ id: "1" }] } })
  const miss = await post(prefixed.origin, "/api/graphql", { query: "{ posts { id } }" })
  expect(miss.status).toBe(404)
})

test("a build with server.graphql off carries no GraphQL code", async () => {
  const fixture: Fixture = await buildFixture("server-routes")
  try {
    const dir = join(fixture.root, ".output/server")
    const files = [...new Bun.Glob("**/*").scanSync({ cwd: dir, dot: true })]
    expect(files.length).toBeGreaterThan(0)
    for (const file of files) {
      const text = await Bun.file(join(dir, file)).text()
      for (const needle of ["createGraphQL", "graphql-response+json", "__schema"]) {
        expect({ file, needle, found: text.includes(needle) }).toEqual({ file, needle, found: false })
      }
    }
  } finally {
    await fixture.close()
  }
})

test("hamur dev answers GET /api/graphql", async () => {
  const root = await prepare(CONFIG)
  const probe = Bun.serve({ port: 0, fetch: () => new Response() })
  const port = probe.port!
  probe.stop(true)
  let output = ""
  const proc = Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(port)], {
    env: cliEnv(),
    cwd: root,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  const decoder = new TextDecoder()
  for (const stream of [proc.stdout, proc.stderr]) {
    void (async () => {
      for await (const chunk of stream) output += decoder.decode(chunk)
    })()
  }
  try {
    const end = Date.now() + 30_000
    while (!output.includes("Local:")) {
      if (Date.now() > end) throw new Error(`the dev server did not start\n${output}`)
      await Bun.sleep(100)
    }
    const response = await fetch(
      `http://localhost:${port}/api/graphql?query=${encodeURIComponent("{ posts { title } }")}`,
      { headers: { accept: "application/graphql-response+json" } },
    )
    expect(await response.json()).toEqual({ data: { posts: [{ title: "Hello" }] } })
  } finally {
    await stopProcess(proc)
  }
}, 60_000)

const INTROSPECTION = { query: "{ __schema { queryType { name } } }" }
const cliDev = (root: string, port: number) =>
  Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(port)], {
    env: cliEnv(),
    cwd: root,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })

test("hamur dev answers an introspection query by default", async () => {
  const root = await prepare(
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", preset: "bun", server: { graphql: true } }));\n`,
  )
  const probe = Bun.serve({ port: 0, fetch: () => new Response() })
  const port = probe.port!
  probe.stop(true)
  let output = ""
  const proc = cliDev(root, port)
  const decoder = new TextDecoder()
  for (const stream of [proc.stdout, proc.stderr]) {
    void (async () => {
      for await (const chunk of stream) output += decoder.decode(chunk)
    })()
  }
  try {
    const end = Date.now() + 30_000
    while (!output.includes("Local:")) {
      if (Date.now() > end) throw new Error(`the dev server did not start\n${output}`)
      await Bun.sleep(100)
    }
    const response = await post(`http://localhost:${port}`, "/api/graphql", INTROSPECTION)
    expect(await response.json()).toEqual({ data: { __schema: { queryType: { name: "Query" } } } })
  } finally {
    await stopProcess(proc)
  }
}, 60_000)

async function outputText(root: string, dir: string): Promise<string> {
  let text = ""
  for (const file of new Bun.Glob("**/*").scanSync({ cwd: join(root, dir), dot: true }))
    text += await Bun.file(join(root, dir, file)).text()
  return text
}

test("a build without introspection refuses it and carries no introspection code or descriptions", async () => {
  const root = await prepare(
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", preset: "bun", server: { graphql: true } }));\n`,
  )
  const off = await serve(root)
  try {
    const response = await post(off.origin, "/api/graphql", INTROSPECTION)
    const body = (await response.json()) as { errors: { extensions: { code: string } }[] }
    expect(body.errors[0]!.extensions.code).toBe("INTROSPECTION_DISABLED")
    const text = await outputText(root, ".output/server")
    expect(text).not.toContain("__InputValue")
    expect(text).not.toContain("Every post.")
  } finally {
    await off.stop()
  }
}, 60_000)

test("a build with introspection: true answers it and carries the descriptions", async () => {
  const root = await prepare(
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", preset: "bun", server: { graphql: { introspection: true } } }));\n`,
  )
  const on = await serve(root)
  try {
    const response = await post(on.origin, "/api/graphql", INTROSPECTION)
    expect(await response.json()).toEqual({ data: { __schema: { queryType: { name: "Query" } } } })
    const text = await outputText(root, ".output/server")
    expect(text).toContain("__InputValue")
    expect(text).toContain("Every post.")
  } finally {
    await on.stop()
  }
}, 60_000)
