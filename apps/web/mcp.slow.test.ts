import { afterAll, beforeAll, expect, spyOn, test } from "bun:test"
import { rm } from "node:fs/promises"
import { join } from "node:path"
import { build } from "../../packages/hamur/src/build/build.ts"
import { createContext } from "../../packages/hamur/src/build/context.ts"
import { copyDocsSite } from "../../tests/utils/docs-site.ts"

const VERSION = "2026-07-28"
const META = { "io.modelcontextprotocol/protocolVersion": VERSION, "io.modelcontextprotocol/clientCapabilities": {} }

let work = ""
let app: { fetch(request: Request): Promise<Response> }

beforeAll(async () => {
  work = await copyDocsSite("mcp")
  const hamur = await createContext({ rootDir: work, overrides: { preset: "bun" } })
  await build(hamur)
  app = (await import(join(work, ".output/server/index.mjs"))).default
}, 900_000)

afterAll(() => rm(work, { recursive: true, force: true }))

interface ToolResult {
  isError?: boolean
  content: Array<{ type: string; text: string }>
}

async function call(name: string, args: Record<string, unknown>): Promise<ToolResult> {
  const response = await app.fetch(
    new Request("http://localhost/api/mcp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        "mcp-protocol-version": VERSION,
        "mcp-method": "tools/call",
        "mcp-name": name,
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name, arguments: args, _meta: META },
      }),
    }),
  )
  expect(response.status).toBe(200)
  return ((await response.json()) as { result: ToolResult }).result
}

const data = async <T>(name: string, args: Record<string, unknown>): Promise<T> => {
  const result = await call(name, args)
  expect(result.isError).toBeUndefined()
  return JSON.parse(result.content[0]!.text) as T
}

test("search_docs ranks the getting-started page first for its title", async () => {
  const hits = await data<Array<{ path: string; url: string }>>("search_docs", { query: "getting started" })
  expect(hits[0]!.path).toBe("/getting-started")
  expect(hits[0]!.url).toStartWith("https://server.hamur.dev/getting-started")
  expect(hits.length).toBeLessThanOrEqual(8)
}, 60_000)

test("search_docs finds the data page for useFetch and honours limit", async () => {
  const hits = await data<Array<{ path: string }>>("search_docs", { query: "useFetch", limit: 20 })
  expect(hits.map((hit) => hit.path)).toContain("/data")
  expect(await data<unknown[]>("search_docs", { query: "useFetch", limit: 2 })).toHaveLength(2)
})

test("get_page returns the Markdown that /routing.md serves", async () => {
  const page = await data<{ path: string; title: string; markdown: string }>("get_page", { path: "/routing" })
  expect(page.path).toBe("/routing")
  expect(page.markdown).toBe(await Bun.file(join(work, ".output/public/routing.md")).text())
  expect(page.markdown).not.toContain("@include")
})

test("list_api returns the anchor of useHead on each page that documents it, and every symbol without one", async () => {
  const found = await data<Array<{ symbol: string; path: string; anchor: string; url: string }>>("list_api", {
    symbol: "useHead",
  })
  expect(found.map((hit) => hit.path).sort()).toEqual(["/api-reference/adapter-qwik", "/api-reference/adapters"])
  for (const hit of found) {
    expect(hit.symbol).toBe("useHead")
    expect(hit.anchor).not.toBe("")
    expect(hit.url).toBe(`https://server.hamur.dev${hit.path}#${hit.anchor}`)
  }
  expect((await data<unknown[]>("list_api", {})).length).toBeGreaterThan(found.length)
})

test("an unknown page is a tool error that points at search_docs", async () => {
  const result = await call("get_page", { path: "/nope" })
  expect(result.isError).toBe(true)
  expect(result.content[0]!.text).toBe('No docs page "/nope"; call search_docs to find the path')
})

const BUG = {
  title: "t",
  adapter: "html 0.0.2",
  preset: "bun",
  runtime: "1.4.5",
  info: "Hamur 0.0.2",
  reproduction: "r",
}

test("format_bug_report returns the text and the filled-in form", async () => {
  const report = await data<{ text: string; link: string; paste: string[] }>("format_bug_report", BUG)
  expect(report.text).toContain("### Reproduction\n\nr")
  expect(new URL(report.link).searchParams.get("reproduction")).toBe("r")
  expect(report.paste).toEqual([])
})

test("format_bug_report refuses an empty reproduction and a text GitHub does not take", async () => {
  const empty = await call("format_bug_report", { ...BUG, reproduction: " \n" })
  expect(empty.isError).toBe(true)
  expect(empty.content[0]!.text).toBe("reproduction: Expected a text that is not empty")
  const long = await call("format_bug_report", { ...BUG, reproduction: "x".repeat(65_536) })
  expect(long.isError).toBe(true)
  expect(long.content[0]!.text).toContain("GitHub takes 65536")
})

const FILES = { "app/pages/index.ts": 'export default () => "<h1>a</h1>"', "app/app.ts": null }

async function shared(answer: () => Response, args: Record<string, unknown> = { files: FILES }) {
  const sent: Array<{ url: string; init: RequestInit }> = []
  const stub = spyOn(globalThis, "fetch").mockImplementation((async (url: string, init: RequestInit) => {
    sent.push({ url, init })
    return answer()
  }) as unknown as typeof fetch)
  try {
    return { result: await call("create_reproduction", args), sent }
  } finally {
    stub.mockRestore()
  }
}

test("create_reproduction sends its input to the playground and returns the link", async () => {
  const args = { framework: "react", files: FILES, open: ["app/pages/index.ts"], preview: "/" }
  const url = "https://play.hamur.dev/?framework=react#v=0.0.0&files=x"
  const { result, sent } = await shared(() => Response.json({ url }), args)
  expect(result.isError).toBeUndefined()
  expect(JSON.parse(result.content[0]!.text)).toEqual({ url })
  expect(sent).toHaveLength(1)
  expect(sent[0]!.url).toBe("https://play.hamur.dev/api/share")
  expect(sent[0]!.init.method).toBe("POST")
  expect(new Headers(sent[0]!.init.headers).get("content-type")).toBe("application/json")
  expect(JSON.parse(sent[0]!.init.body as string)).toEqual(args)
  expect(sent[0]!.init.signal).toBeInstanceOf(AbortSignal)
})

test.each<[string, () => Response, string]>([
  [
    "a refusal",
    () => Response.json({ error: 'preview: it starts with "/"' }, { status: 400 }),
    'preview: it starts with "/"',
  ],
  ["another status", () => new Response("down", { status: 502 }), "play.hamur.dev/api/share answered 502"],
  [
    "a body over the limit",
    () => Response.json({ error: "the body is over 1 MiB" }, { status: 413 }),
    "play.hamur.dev/api/share answered 413",
  ],
  [
    "no answer",
    () => {
      throw new DOMException("The operation timed out.", "TimeoutError")
    },
    "play.hamur.dev/api/share did not answer within 10 s",
  ],
])("create_reproduction: %s is a tool error", async (_, answer, message) => {
  const { result } = await shared(answer)
  expect(result.isError).toBe(true)
  expect(result.content[0]!.text).toBe(message)
})
