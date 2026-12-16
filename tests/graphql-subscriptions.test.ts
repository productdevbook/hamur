import { afterAll, describe, expect, test } from "bun:test"
import { cp, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { linkPackages, serveOutput, type ServedOutput, writeDoorFiles } from "./utils/app.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const FIXTURE = join(import.meta.dir, "fixtures/graphql")
const roots: string[] = []
const servers: ServedOutput[] = []

const SCHEMA = `type Subscription {
  ticks(to: Int!): Int!
  forever: Int!
}
`
const RESOLVERS = `const state = ((globalThis as any).__subscriptions ??= { returned: 0 });
export default {
  Subscription: {
    ticks: {
      subscribe: async function* (_parent: unknown, { to }: { to: number }) {
        for (let n = 1; n <= to; n++) yield { ticks: n };
      },
    },
    forever: {
      subscribe: () => {
        let n = 0;
        let timer: ReturnType<typeof setTimeout> | undefined;
        let wake: ((step: IteratorResult<unknown>) => void) | undefined;
        const iterator = {
          [Symbol.asyncIterator]: () => iterator,
          next: () => new Promise<IteratorResult<unknown>>((resolve) => {
            wake = resolve;
            timer = setTimeout(() => resolve({ done: false, value: { forever: ++n } }), 5);
          }),
          return: async () => {
            clearTimeout(timer);
            wake?.({ done: true, value: undefined });
            state.returned++;
            return { done: true, value: undefined };
          },
        };
        return iterator;
      },
    },
  },
};
`
const RETURNED = `export default () => ({ returned: (globalThis as any).__subscriptions?.returned ?? 0 });\n`
const OPERATIONS = `subscription Ticks {\n  ticks(to: 3)\n}\n\nsubscription Forever {\n  forever\n}\n`

interface App {
  root: string
  ids: Record<string, string>
}

async function prepare(preset: string, graphql: string): Promise<App> {
  const root = await mkdtemp(join(tmpdir(), `hamur-graphql-sse-${preset}-`))
  roots.push(root)
  await cp(FIXTURE, root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
  })
  await writeFile(
    join(root, "hamur.config.ts"),
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", preset: ${JSON.stringify(preset)}, server: { graphql: ${graphql} } }));\n`,
  )
  await writeFile(join(root, "server/graphql/events.graphql"), SCHEMA)
  await writeFile(join(root, "server/graphql/events.resolver.ts"), RESOLVERS)
  await writeFile(join(root, "app/graphql/events.graphql"), OPERATIONS)
  await writeDoorFiles(root, { "/api/returned": RETURNED })
  await linkPackages(root)
  const hamur = await createContext({ rootDir: root })
  await build(hamur)
  return {
    root,
    ids: Object.fromEntries(hamur.graphql!.operations!.map((operation) => [operation.name, operation.documentId])),
  }
}

afterAll(async () => {
  await Promise.all(servers.splice(0).map((server) => server.stop()))
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

const TICKS =
  'event: next\ndata: {"data":{"ticks":1}}\n\nevent: next\ndata: {"data":{"ticks":2}}\n\nevent: next\ndata: {"data":{"ticks":3}}\n\nevent: complete\ndata: \n\n'
const SSE = { accept: "text/event-stream" }
const byQuery = (query: string) => `/api/graphql?query=${encodeURIComponent(query)}`
const byId = (app: App, name: string) => `/api/graphql?documentId=${encodeURIComponent(app.ids[name]!)}`

type Fetch = (path: string, init?: RequestInit) => Promise<Response>

const returnedCount = async (fetch: Fetch) =>
  ((await (await fetch("/api/returned")).json()) as { returned: number }).returned

async function waitForReturn(fetch: Fetch, before: number): Promise<void> {
  let count = before
  for (let i = 0; i < 200 && count === before; i++) {
    await Bun.sleep(10)
    count = await returnedCount(fetch)
  }
  expect(count).toBe(before + 1)
}

async function disconnects(fetch: Fetch, path: string): Promise<void> {
  const before = await returnedCount(fetch)
  const controller = new AbortController()
  const response = await fetch(path, { headers: SSE, signal: controller.signal })
  expect(response.headers.get("content-type")).toBe("text/event-stream; charset=utf-8")
  const reader = response.body!.getReader()
  expect(new TextDecoder().decode((await reader.read()).value)).toStartWith(
    'event: next\ndata: {"data":{"forever":1}}\n\n',
  )
  controller.abort()
  await reader.cancel().catch(() => {})
  await waitForReturn(fetch, before)
}

async function streams(fetch: Fetch, path: string): Promise<void> {
  const response = await fetch(path, { headers: SSE })
  expect(response.status).toBe(200)
  expect(await response.text()).toBe(TICKS)
}

describe("bun preset", () => {
  test("streams a trusted subscription by documentId, refuses a query string, and a disconnect returns the source", async () => {
    const app = await prepare("bun", `{ documents: "trusted" }`)
    const served = await serveOutput(app.root, "bun")
    servers.push(served)
    const fetchServed: Fetch = (path, init) => fetch(served.origin + path, init)
    await streams(fetchServed, byId(app, "Ticks"))
    const posted = await fetchServed("/api/graphql", {
      method: "POST",
      headers: { ...SSE, "content-type": "application/json" },
      body: JSON.stringify({ documentId: app.ids.Ticks }),
    })
    expect(await posted.text()).toBe(TICKS)
    const refused = await fetchServed(byQuery("subscription { ticks(to: 3) }"), { headers: SSE })
    expect(((await refused.json()) as { errors: { extensions: { code: string } }[] }).errors[0]!.extensions.code).toBe(
      "PERSISTED_DOCUMENT_REQUIRED",
    )
    await disconnects(fetchServed, byId(app, "Forever"))
  }, 120_000)
})

describe("node preset", () => {
  test("streams a subscription over node:http, and a disconnect returns the source", async () => {
    const app = await prepare("node", "true")
    const served = await serveOutput(app.root, "node")
    servers.push(served)
    const fetchServed: Fetch = (path, init) => fetch(served.origin + path, init)
    await streams(fetchServed, byQuery("subscription { ticks(to: 3) }"))
    await streams(fetchServed, byId(app, "Ticks"))
    await disconnects(fetchServed, byQuery("subscription { forever }"))
  }, 120_000)
})

describe("cloudflare preset", () => {
  test("the worker streams a subscription, and an abort or a cancelled body returns the source", async () => {
    const app = await prepare("cloudflare", "true")
    const worker = (await import(join(app.root, ".output/server/index.mjs"))).default as {
      fetch(request: Request, env?: unknown, ctx?: unknown): Promise<Response>
    }
    const ctx = { waitUntil: () => {}, passThroughOnException: () => {} }
    const fetchWorker: Fetch = (path, init) => worker.fetch(new Request(new URL(path, "http://worker"), init), {}, ctx)
    await streams(fetchWorker, byQuery("subscription { ticks(to: 3) }"))
    await streams(fetchWorker, byId(app, "Ticks"))
    await disconnects(fetchWorker, byQuery("subscription { forever }"))

    const before = await returnedCount(fetchWorker)
    const response = await fetchWorker(byQuery("subscription { forever }"), { headers: SSE })
    const reader = response.body!.getReader()
    await reader.read()
    await reader.cancel()
    await waitForReturn(fetchWorker, before)
  }, 120_000)
})
