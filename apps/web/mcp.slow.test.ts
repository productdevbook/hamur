import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, rm } from "node:fs/promises"
import { join } from "node:path"
import { build } from "../../packages/hamur/src/build/build.ts"
import { createContext } from "../../packages/hamur/src/build/context.ts"

const docsSite = import.meta.dir
const VERSION = "2026-07-28"
const META = { "io.modelcontextprotocol/protocolVersion": VERSION, "io.modelcontextprotocol/clientCapabilities": {} }

let work = ""
let app: { fetch(request: Request): Promise<Response> }

beforeAll(async () => {
  work = await mkdtemp(join(docsSite, "test/mcp-"))
  await mkdir(work, { recursive: true })
  for (const name of [
    "app",
    "build",
    "content",
    "data",
    "lib",
    "public",
    "samples",
    "server",
    "hamur.config.ts",
    "tsconfig.json",
    "content.config.ts",
    "package.json",
  ]) {
    await cp(join(docsSite, name), join(work, name), { recursive: true })
  }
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
