import { afterAll, afterEach, beforeAll, expect, test } from "bun:test"
import { join } from "node:path"
import { setPrerenderedData } from "../../../packages/hamur/src/app/data.ts"
import { serverFunctionStub } from "../../../packages/hamur/src/app/server-function-call.ts"
import { functionInputHash } from "../../../packages/hamur/src/shared/function-hash.ts"
import { parse, stringify } from "../../../packages/hamur/src/shared/serialize.ts"
import { buildFixture, type Fixture } from "../../utils/app.ts"
import { diagnostic } from "../../../packages/hamur/src/shared/diagnostics/index.ts"
import { posix } from "../../utils/paths.ts"

let site: Fixture
let server: Fixture
const warnings: string[] = []
const realFetch = globalThis.fetch
const idOf = (name: string) => new Bun.CryptoHasher("sha256").update(`#server#${name}`).digest("hex").slice(0, 16)
const ids = { forecast: idOf("forecast"), fragile: idOf("fragile"), pinned: idOf("pinned") }
const plainId = new Bun.CryptoHasher("sha256").update("#server#plainRead").digest("hex").slice(0, 16)

beforeAll(async () => {
  const warn = console.warn
  console.warn = (...args: unknown[]) => void warnings.push(args.join(" "))
  try {
    site = await buildFixture("static-functions")
  } finally {
    console.warn = warn
  }
  server = await buildFixture("static-functions", { preset: "bun" })
})

afterEach(() => {
  globalThis.fetch = realFetch
  setPrerenderedData(false)
})

afterAll(async () => {
  await site?.close()
  await server?.close()
})

const answerFile = (id: string, input: unknown) =>
  Bun.file(join(site.root, ".output/public/_hamur/fn", id, `${functionInputHash(input)}.json`))
const stubOf = (id: string) => serverFunctionStub(id, { method: "GET", url: `/_hamur/fn/${id}`, prerender: true })

function serveFromPublic() {
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) =>
    site.fetch(new URL(String(input), "http://localhost").pathname, init)) as typeof fetch
  setPrerenderedData(true)
}

test("the files are the page's call, the inputs() list and an explicit cache; an error answer is skipped with a warning", async () => {
  expect(parse(await answerFile(ids.forecast, "paris").text())).toEqual({
    value: { city: "paris", degrees: 15, at: new Date(0) },
  })
  expect(parse(await answerFile(ids.forecast, "oslo").text())).toEqual({
    value: { city: "oslo", degrees: 12, at: new Date(0) },
  })
  expect(parse(await answerFile(ids.pinned, 21).text())).toEqual({ value: 42 })
  expect(parse(await answerFile(ids.fragile, "ok").text())).toEqual({ value: "fine ok" })
  expect(await answerFile(ids.forecast, "tokyo").exists()).toBe(false)
  expect(await answerFile(ids.fragile, "bad").exists()).toBe(false)
  expect(warnings.join("\n")).toContain(
    'functions/forecast.ts#fragile("bad"): the call answered error (500), which is not written',
  )
})

test("the page renders from .output/public with the answer its loader got", async () => {
  const html = await site.html("/")
  expect(html).toContain('<h1 data-city="paris">15<!-- --> degrees in <!-- -->paris</h1>')
})

test("the stub reads the file of its input and never posts; a missing file rejects with a 404 HamurError", async () => {
  serveFromPublic()
  const requests: string[] = []
  const inner = globalThis.fetch
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    requests.push(`${init?.method ?? "GET"} ${String(input)}`)
    return inner(input, init)
  }) as typeof fetch
  expect(await stubOf(ids.forecast)("oslo")).toEqual({ city: "oslo", degrees: 12, at: new Date(0) })
  expect(requests).toEqual([`GET /_hamur/fn/${ids.forecast}/${functionInputHash("oslo")}.json`])
  const missing = await stubOf(ids.forecast)("tokyo").catch((error) => error)
  expect(missing).toMatchObject({ name: "HamurError", status: 404 })
  const unwritten = await stubOf(ids.fragile)("bad").catch((error) => error)
  expect(unwritten).toMatchObject({ status: 404 })
  expect(requests.every((request) => request.startsWith("GET "))).toBe(true)
})

test("a host that answers a missing file with a page is a 404 too", async () => {
  setPrerenderedData(true)
  globalThis.fetch = (async () =>
    new Response("<html></html>", { status: 200, headers: { "content-type": "text/html" } })) as typeof fetch
  expect(await stubOf(ids.forecast)("tokyo").catch((error) => error)).toMatchObject({ status: 404 })
})

test("every file is below _hamur/fn/<16 hex id>/<16 hex hash>.json", async () => {
  const names = [...new Bun.Glob("_hamur/fn/**/*").scanSync({ cwd: join(site.root, ".output/public") })]
    .map((name) => posix(name))
    .sort()
  expect(names.length).toBe(5)
  for (const name of names) expect(name).toMatch(/^_hamur\/fn\/[0-9a-f]{16}\/[0-9a-f]{16}\.json$/)
})

test("a plain GET a page called gets its file with no prerender key, and its stub reads it", async () => {
  expect(parse(await answerFile(plainId, "a").text())).toEqual({ value: "plain a" })
  serveFromPublic()
  const stub = serverFunctionStub(plainId, {
    method: "GET",
    url: `/_hamur/fn/${plainId}`,
    label: "functions/posts.ts#plainRead",
  })
  expect(await stub("a")).toBe("plain a")
  expect(await stub("b").catch((error) => error)).toMatchObject({
    status: 404,
    message: "No prerendered answer of functions/posts.ts#plainRead for this input",
  })
})

test("a POST handler called in the crawl warns once and its stub rejects before any request", async () => {
  const line = diagnostic(
    "HAMUR_W1208",
    'Prerender: functions/posts.ts#postRead ran while prerendering /, but it is a POST handler and a static site has no server: the page renders, and a refresh or a new input fails. Declare it method: "GET".',
  )
  expect(warnings.filter((text) => text.includes(line))).toHaveLength(1)
  setPrerenderedData(true)
  let requests = 0
  globalThis.fetch = (async () => (requests++, new Response())) as unknown as typeof fetch
  const stub = serverFunctionStub("x", { method: "POST", url: "/_hamur/fn/x", label: "functions/posts.ts#postRead" })
  expect(await stub(1).catch((error) => error)).toMatchObject({
    name: "HamurError",
    status: 405,
    message: "functions/posts.ts#postRead is a POST handler; a static site has no server",
  })
  expect(requests).toBe(0)
})

test("a server preset writes no answer file", async () => {
  expect(
    await Bun.file(join(server.root, ".output/public/_hamur/fn", plainId, `${functionInputHash("a")}.json`)).exists(),
  ).toBe(false)
})

test("on a server preset a prerender function is a cached GET with a year of max-age, keyed by build", async () => {
  const input = encodeURIComponent(stringify("rome", "input"))
  const first = await server.fetch(`/_hamur/fn/${ids.forecast}?input=${input}`)
  expect([first.status, first.headers.get("x-hamur-fn"), first.headers.get("cache-control")]).toEqual([
    200,
    "value",
    "public, max-age=31536000",
  ])
  expect(first.headers.get("set-cookie")).toBeNull()
  expect((parse(await first.text()) as { value: { city: string } }).value.city).toBe("rome")
  const pinned = await server.fetch(`/_hamur/fn/${ids.pinned}?input=${encodeURIComponent(stringify(4, "input"))}`)
  expect(pinned.headers.get("cache-control")).toBe("public, max-age=60")
})

test("the inputs() list is not reachable by a request header", async () => {
  const response = await server.fetch(
    `/_hamur/fn/${ids.forecast}?input=${encodeURIComponent(stringify("rome", "input"))}`,
    { headers: { "x-hamur-prerender": "inputs" } },
  )
  expect((parse(await response.text()) as { value: { city: string } }).value.city).toBe("rome")
})
