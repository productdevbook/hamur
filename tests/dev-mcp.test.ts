import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createDevServer } from "../packages/hamur/src/kit/index.ts"
import type { HamurServer } from "../packages/hamur/src/kit/programmatic.ts"
import { linkPackages } from "./utils/app.ts"
import { stopProcess } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const roots: string[] = []
const procs: Bun.Subprocess[] = []

afterEach(async () => {
  for (const proc of procs.splice(0)) {
    await stopProcess(proc)
  }
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

function freePort(): number {
  const probe = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response() })
  const { port } = probe
  probe.stop(true)
  return port!
}

async function until<T>(
  read: () => Promise<T>,
  done: (value: T) => boolean,
  what: string,
  output: () => string,
  ms = 20_000,
): Promise<T> {
  const end = Date.now() + ms
  let last: T | undefined
  while (Date.now() < end) {
    try {
      last = await read()
      if (done(last)) return last
    } catch {}
    await Bun.sleep(100)
  }
  throw new Error(`Timed out waiting for ${what}; last value ${JSON.stringify(last)}\n${output()}`)
}

type Listed = { ttlMs?: number; instructions?: string; prompts?: Array<{ name: string; description?: string }> }

async function edit(file: string, from: string, to: string): Promise<void> {
  const text = await readFile(file, "utf8")
  expect(text).toContain(from)
  await writeFile(file, text.replace(from, to))
}

test("hamur dev answers ttlMs 0 and an edit of the endpoint or a listed handler shows in the next list", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-dev-mcp-"))
  roots.push(root)
  await cp(join(import.meta.dir, "fixtures/mcp"), root, {
    recursive: true,
    filter: (source) => !source.endsWith(".test.ts"),
  })
  await linkPackages(root)
  const port = freePort()
  const base = `http://127.0.0.1:${port}`
  const proc = Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(port), "--host", "127.0.0.1"], {
    cwd: root,
    env: process.env,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  procs.push(proc)
  let output = ""
  const decoder = new TextDecoder()
  for (const stream of [proc.stdout, proc.stderr]) {
    void (async () => {
      for await (const chunk of stream) output += decoder.decode(chunk)
    })()
  }
  await until(
    async () => output,
    (text) => text.includes("Local:"),
    "the dev server",
    () => output,
    30_000,
  )

  const ask = async (method: string): Promise<Listed> => {
    const headers = {
      "content-type": "application/json",
      accept: "application/json",
      "mcp-protocol-version": "2025-11-25",
    }
    const answer = await fetch(`${base}/mcp`, {
      method: "POST",
      headers,
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: {} }),
    })
    return ((await answer.json()) as { result: Listed }).result
  }
  const first = await until(
    () => ask("prompts/list"),
    (listed) => Array.isArray(listed.prompts),
    "the prompt list",
    () => output,
  )
  expect(first.ttlMs).toBe(0)
  expect(first.prompts?.[0]).toMatchObject({ name: "review", description: "Ask for a review of a draft" })

  await edit(join(root, "server/prompts.ts"), "Ask for a review of a draft", "Ask for a second review")
  await until(
    () => ask("prompts/list"),
    (listed) => listed.prompts?.[0]?.description === "Ask for a second review",
    "the edited prompt",
    () => output,
  )

  await edit(join(root, "server/mcp.ts"), "Tools for the fixture's posts.", "Edited instructions.")
  await until(
    () => ask("initialize"),
    (answered) => answered.instructions === "Edited instructions.",
    "the edited endpoint",
    () => output,
  )

  await edit(join(root, "server/mcp.ts"), "prompts: { review, chat, broken }", "prompts: { chat, broken }")
  await until(
    () => ask("prompts/list"),
    (listed) => listed.prompts?.map(({ name }) => name).join(",") === "chat,broken",
    "the shorter list",
    () => output,
  )
}, 120_000)

const DEV_FIXTURE = join(import.meta.dir, "fixtures/dev-server")
const CONFIG = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", runtimeConfig: { dbUrl: "c1044-private-value", public: { site: "c1044-public-site", apiKey: "c1044-api-key-value" } } }));\n`
const devRoots: string[] = []

afterAll(async () => {
  await Promise.all(devRoots.map((root) => rm(root, { recursive: true, force: true })))
})

async function fixture(config = CONFIG): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-dev-mcp-"))
  devRoots.push(root)
  await cp(DEV_FIXTURE, root, { recursive: true })
  await writeFile(join(root, "hamur.config.ts"), config)
  await linkPackages(root)
  return root
}

const endpoint = (server: HamurServer) => new URL("_hamur/dev/mcp", server.url).href

function post(server: HamurServer, body: unknown, headers: Record<string, string> = {}): Promise<Response> {
  return fetch(endpoint(server), {
    method: "POST",
    headers: { "content-type": "application/json", "mcp-protocol-version": "2025-11-25", ...headers },
    body: JSON.stringify(body),
  })
}

async function call(
  server: HamurServer,
  name: string,
  args: Record<string, unknown> = {},
): Promise<{ structuredContent?: any; content: Array<{ text: string }>; isError?: boolean }> {
  const response = await post(server, {
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: { name, arguments: args },
  })
  expect(response.status).toBe(200)
  const body = (await response.json()) as {
    result: { structuredContent?: unknown; content: Array<{ text: string }>; isError?: boolean }
  }
  return body.result as never
}

async function waitFor<T>(read: () => Promise<T>, done: (value: T) => boolean, ms = 30_000): Promise<T> {
  const end = Date.now() + ms
  let last: T | undefined
  while (Date.now() < end) {
    last = await read()
    if (done(last)) return last
    await Bun.sleep(200)
  }
  throw new Error(`Timed out; last value ${JSON.stringify(last)}`)
}

describe("the dev MCP endpoint", () => {
  let root: string
  let server: HamurServer
  beforeAll(async () => {
    root = await fixture()
    await writeFile(
      join(root, "server/posts.ts"),
      `import { defineHandler, std } from "hamur/server"\nexport const getPost = defineHandler({ method: "GET", input: std.object({ id: std.string() }), handler: ({ id }) => ({ title: id }) })\n`,
    )
    await writeFile(
      join(root, "server/index.ts"),
      `${await readFile(join(root, "server/index.ts"), "utf8")}export { getPost } from "./posts.ts"\n`,
    )
    await mkdir(join(root, "app/pages/posts"), { recursive: true })
    await writeFile(
      join(root, "app/pages/posts/[id].ts"),
      `import { param, read } from "hamur/app"\nimport { getPost } from "#server"\nexport const reads = { post: read(getPost, { id: param("id") }), same: read(getPost, { id: param("id") }) }\nexport default (): string => "<main>post</main>"\n`,
    )
    await writeFile(join(root, "app/pages/old.load.ts"), `export const load = () => ({ old: true })\n`)
    await writeFile(join(root, "app/pages/old.ts"), `export default (): string => "<main>old</main>"\n`)
    server = await createDevServer({ rootDir: root, port: 0 })
  }, 90_000)
  afterAll(async () => {
    await server?.close()
  })

  test("tools/list returns the seven tools; server/discover names hamur-dev with ttlMs 0", async () => {
    const list = (await (await post(server, { jsonrpc: "2.0", id: 1, method: "tools/list" })).json()) as {
      result: { tools: Array<{ name: string; annotations: Record<string, boolean> }>; ttlMs: number }
    }
    expect(list.result.tools.map((tool) => tool.name)).toEqual([
      "get_errors",
      "get_logs",
      "get_routes",
      "get_page",
      "compile_route",
      "get_config",
      "get_handlers",
    ])
    expect(list.result.ttlMs).toBe(0)
    expect(list.result.tools.find((tool) => tool.name === "compile_route")!.annotations).toEqual({
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
    })
    expect(
      list.result.tools
        .filter((tool) => tool.name !== "compile_route")
        .every((tool) => tool.annotations.readOnlyHint === true),
    ).toBe(true)
    const meta = {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {},
    }
    const discover = (await (
      await post(
        server,
        { jsonrpc: "2.0", id: 2, method: "server/discover", params: { _meta: meta } },
        { "mcp-protocol-version": "2026-07-28", "mcp-method": "server/discover" },
      )
    ).json()) as { result: { _meta: Record<string, { name: string }>; ttlMs: number; instructions: string } }
    expect(discover.result._meta["io.modelcontextprotocol/serverInfo"]!.name).toBe("hamur-dev")
    expect(discover.result.ttlMs).toBe(0)
    expect(discover.result.instructions).toContain("get_errors")
  })

  test("get_routes lists the pages with their files and equals GET /_hamur/routes", async () => {
    const result = await call(server, "get_routes")
    const pages = result.structuredContent.pages as Array<{ path: string; file: string }>
    expect(pages.find((page) => page.path === "/about")?.file).toBe("app/pages/about.ts")
    expect(pages.find((page) => page.path === "/")?.file).toBe("app/pages/index.ts")
    const table = await (
      await fetch(new URL("_hamur/routes", server.url), { headers: { accept: "application/json" } })
    ).json()
    expect(result.structuredContent).toEqual(table)
  })

  test("get_page answers the matched chain and loaders without rendering; an unmatched path is a tool error", async () => {
    const page = (await call(server, "get_page", { path: "/" })).structuredContent
    expect(page.chain.map((entry: { file: string }) => entry.file)).toEqual(["app/pages/index.ts"])
    expect(page.loaders).toEqual([])
    expect((await call(server, "get_page", { path: "/old" })).structuredContent.loaders).toEqual([
      "app/pages/old.load.ts",
    ])
    const missing = await call(server, "get_page", { path: "/nope/deeper" })
    expect(missing).toMatchObject({ isError: true, content: [{ text: 'No page matches "/nope/deeper"' }] })
    expect((await call(server, "get_page", { path: "about" })).content[0]!.text).toBe(
      'path must start with "/" (got "about")',
    )
    expect((await call(server, "get_page", { path: "https://example.com/" })).content[0]!.text).toBe(
      'path must be a path, not a URL (got "https://example.com/")',
    )
  })

  test("compile_route of / is 200 with a head, of /missing a result with status 404, of /log-boom a 500 with its ssr error", async () => {
    const home = (await call(server, "compile_route", { path: "/" })).structuredContent
    expect(home.status).toBe(200)
    expect(home.head).toStartWith("<head")
    const missing = await call(server, "compile_route", { path: "/missing" })
    expect(missing.isError).toBeUndefined()
    expect(missing.structuredContent.status).toBe(404)
    const boom = (await call(server, "compile_route", { path: "/log-boom" })).structuredContent
    expect(boom.status).toBe(500)
    expect(boom.errors).toContainEqual(
      expect.objectContaining({ kind: "ssr", url: "/log-boom", file: "server/pages/log-boom.ts" }),
    )
  })

  test("get_page lists the reads of the page, and compile_route those its render ran with their input, cache state and time", async () => {
    const known = (name: string) => ({
      level: "posts-id",
      name,
      file: "app/pages/posts/[id].ts",
      handler: "posts.ts#getPost",
      start: "click",
    })
    const page = (await call(server, "get_page", { path: "/posts/7" })).structuredContent
    const input = { id: { "~p": "id" } }
    expect(page.reads).toEqual([
      { ...known("post"), input },
      { ...known("same"), input },
    ])
    const { reads } = (await call(server, "compile_route", { path: "/posts/7" })).structuredContent
    const ms = expect.any(Number)
    expect(reads).toEqual([
      { ...known("post"), input: { id: "7" }, cache: "miss", ms },
      { ...known("same"), input: { id: "7" }, cache: "hit", ms },
    ])
    expect((await call(server, "compile_route", { path: "/about" })).structuredContent.reads).toEqual([])
  })

  test("get_logs with a reqId returns only that request's records", async () => {
    const response = await fetch(new URL("about", server.url), { headers: { accept: "text/html" } })
    await response.text()
    const reqId = response.headers.get("x-request-id")!
    expect(reqId).toBeTruthy()
    const { records } = (
      await waitFor(
        () => call(server, "get_logs", { reqId }),
        (result) => result.structuredContent.records.length > 0,
      )
    ).structuredContent
    expect(records.every((record: { bindings: { reqId?: string } }) => record.bindings.reqId === reqId)).toBe(true)
    expect((await call(server, "get_logs", { limit: 0 })).content[0]!.text).toBe(
      "limit: must be an integer from 1 to 1000 (got 0)",
    )
  })

  test("get_config holds no private runtimeConfig value and no value of a key named apiKey", async () => {
    const result = await call(server, "get_config")
    const text = JSON.stringify(result.structuredContent)
    expect(text).not.toContain("c1044-private-value")
    expect(text).not.toContain("c1044-api-key-value")
    expect(text).toContain("c1044-public-site")
    expect(result.structuredContent.runtimeConfig.dbUrl).toBe("[redacted]")
  })

  test("get_handlers lists a route handler as kind route with its route", async () => {
    const { handlers } = (await call(server, "get_handlers")).structuredContent
    expect(handlers).toContainEqual(expect.objectContaining({ kind: "route", route: "/api/hello" }))
    expect(handlers).toContainEqual(expect.objectContaining({ kind: "websocket" }))
  })

  test("a cross-site Origin, another Host and a forwarded request without the dev cookie are refused; GET is 405", async () => {
    const cross = await post(
      server,
      { jsonrpc: "2.0", id: 1, method: "tools/list" },
      { origin: "https://evil.example" },
    )
    expect(cross.status).toBe(403)
    expect(await cross.text()).toBe("Cross-site request to /_hamur/dev/mcp refused")
    const host = await post(server, { jsonrpc: "2.0", id: 1, method: "tools/list" }, { host: "evil.example" })
    expect(host.status).toBe(403)
    expect(await host.text()).toContain('Blocked request. This host ("evil.example") is not allowed')
    const forwarded = await post(
      server,
      { jsonrpc: "2.0", id: 1, method: "tools/list" },
      { "x-forwarded-for": "203.0.113.9" },
    )
    expect(forwarded.status).toBe(403)
    expect(await forwarded.text()).toStartWith("/_hamur/dev/mcp needs the dev token on this device")
    const get = await fetch(endpoint(server))
    expect(get.status).toBe(405)
    expect(get.headers.get("allow")).toBe("POST")
  })

  test("after a page file is broken, get_errors returns its file and line", async () => {
    await writeFile(
      join(root, "app/pages/about.ts"),
      `export default function About(): string {\n  return "<main>" +;\n}\n`,
    )
    const { errors } = (
      await waitFor(
        () => call(server, "get_errors"),
        (result) => result.structuredContent.errors.some((error: { kind: string }) => error.kind === "build"),
      )
    ).structuredContent
    const build = errors.find((error: { kind: string }) => error.kind === "build")
    expect(build).toMatchObject({ file: "app/pages/about.ts", line: 2 })
    expect(Date.parse(build.time)).not.toBeNaN()
  }, 60_000)
})

test("devServer.mcp: false leaves /_hamur/dev/mcp unanswered (404)", async () => {
  const root = await fixture(
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", devServer: { mcp: false } }));\n`,
  )
  const server = await createDevServer({ rootDir: root, port: 0 })
  try {
    const response = await post(server, { jsonrpc: "2.0", id: 1, method: "tools/list" })
    await response.body?.cancel()
    expect(response.status).toBe(404)
  } finally {
    await server.close()
  }
}, 90_000)
