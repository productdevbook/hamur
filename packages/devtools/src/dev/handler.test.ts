import { expect, test } from "bun:test"
import type { PanelBuild } from "./bundle.ts"
import { createDevtoolsHandler, RPC_MAX_BYTES } from "./handler.ts"

const config = { baseURL: "/base/", shortcut: "shift+alt+d" as const, placement: "bottom-center" as const }

type Rpc = Map<string, { call(args: unknown): Promise<unknown>; module: string }>

function handler(build: PanelBuild, rpc: Rpc = new Map(), log: (message: string) => void = () => {}) {
  return createDevtoolsHandler({
    config,
    bundle: { build: async () => build, drop: () => false },
    routes: { tabs: { method: "GET", answer: () => ({ tabs: [], apps: [] }) } },
    rpc,
    log,
  })
}

const built = handler({ files: new Map([["panel.js", new Blob(["export {};"])]]) })
const get = async (path: string, init?: RequestInit) =>
  (await built(new Request(`http://localhost:3000${path}`, init)))!

test("the panel document carries the security headers and loads panel.js below the base", async () => {
  const response = await get("/base/_hamur/devtools/")
  expect(Object.fromEntries(response.headers)).toMatchObject({
    "content-type": "text/html; charset=utf-8",
    "cache-control": "no-store",
    "content-security-policy": "frame-ancestors 'self'",
    "x-frame-options": "SAMEORIGIN",
    "referrer-policy": "no-referrer",
  })
  expect(await response.text()).toContain('<script type="module" src="/base/_hamur/devtools/panel.js"></script>')
  expect(await (await get("/base/_hamur/devtools/panel.js")).text()).toBe("export {};")
  expect((await get("/base/_hamur/devtools/nope.js")).status).toBe(404)
  expect(await built(new Request("http://localhost:3000/base/other"))).toBeUndefined()
})

test("data routes answer JSON with no-store and nosniff; a name the runner does not answer goes on to the server process", async () => {
  const tabs = await get("/base/_hamur/devtools/api/tabs")
  expect(Object.fromEntries(tabs.headers)).toMatchObject({
    "content-type": "application/json",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  })
  expect(await tabs.json()).toEqual({ tabs: [], apps: [] })
  expect(await built(new Request("http://localhost:3000/base/_hamur/devtools/api/storage/mounts"))).toBeUndefined()
  const posted = await get("/base/_hamur/devtools/api/tabs", { method: "POST" })
  expect(posted.status).toBe(405)
})

test("a route of several methods answers each and refuses another with every method in allow", async () => {
  const both = createDevtoolsHandler({
    config,
    bundle: { build: async () => ({ files: new Map() }), drop: () => false },
    routes: { assets: { method: ["GET", "POST"], answer: (request) => ({ method: request.method }) } },
    rpc: new Map(),
    log: () => {},
  })
  const ask = async (method: string) =>
    (await both(new Request("http://localhost:3000/base/_hamur/devtools/api/assets", { method })))!
  expect(await (await ask("GET")).json()).toEqual({ method: "GET" })
  expect(await (await ask("POST")).json()).toEqual({ method: "POST" })
  const refused = await ask("DELETE")
  expect(refused.status).toBe(405)
  expect(refused.headers.get("allow")).toBe("GET, POST")
  expect(await refused.json()).toEqual({ error: 'Devtools data route "assets" answers GET, POST' })
})

test("a failed panel build shows its error in the content area of the document, without a script", async () => {
  const failed = handler({ error: "The devtools panel build failed:\n<boom>" })
  const text = await (await failed(new Request("http://localhost:3000/base/_hamur/devtools/")))!.text()
  expect(text).toMatch(/<pre data-error class="[^"]*">The devtools panel build failed:\n&#60;boom&#62;<\/pre>/)
  expect(text).not.toContain("panel.js")
})

const calls: unknown[] = []
const logged: string[] = []
const rpc: Rpc = new Map([
  ["test:echo", { call: async (args: unknown) => (calls.push(args), { echo: args }), module: "test" }],
  ["test:throw", { call: async () => Promise.reject(new Error("boom")), module: "test" }],
  ["test:bigint", { call: async () => 1n, module: "test" }],
])
const rpcHandler = handler({ files: new Map() }, rpc, (message) => void logged.push(message))
const call = async (name: string, init: RequestInit = {}) =>
  (await rpcHandler(
    new Request(`http://localhost:3000/base/_hamur/devtools/api/rpc/${name}`, { method: "POST", ...init }),
  ))!
const JSON_TYPE: Record<string, string> = { "content-type": "application/json" }
const FORM_TYPE: Record<string, string> = { "content-type": "application/x-www-form-urlencoded" }

test("an RPC call passes the JSON body to the function and answers { result }; an empty body is undefined", async () => {
  calls.length = 0
  const answer = await call("test%3Aecho", { headers: JSON_TYPE, body: JSON.stringify({ a: 1 }) })
  expect(answer.status).toBe(200)
  expect(answer.headers.get("x-content-type-options")).toBe("nosniff")
  expect(await answer.json()).toEqual({ result: { echo: { a: 1 } } })
  expect(await (await call("test:echo", { headers: JSON_TYPE })).json()).toEqual({ result: {} })
  expect(calls).toEqual([{ a: 1 }, undefined])
})

test("an RPC call is POST only, with a JSON body under the cap", async () => {
  const get = await call("test:echo", { method: "GET" })
  expect(get.status).toBe(405)
  expect(get.headers.get("allow")).toBe("POST")
  for (const init of [{ body: "x=1", headers: FORM_TYPE }, { body: "{", headers: JSON_TYPE }, { body: "plain" }]) {
    const answer = await call("test:echo", init)
    expect(answer.status).toBe(400)
    expect(await answer.json()).toEqual({ error: "The body of a devtools RPC call must be JSON" })
  }
  const big = await call("test:echo", { headers: JSON_TYPE, body: JSON.stringify("x".repeat(RPC_MAX_BYTES)) })
  expect(big.status).toBe(413)
})

test("only registered names are called: prototype keys and unknown names answer 404", async () => {
  calls.length = 0
  for (const name of ["__proto__", "constructor", "toString", "hasOwnProperty", "test:nope"]) {
    const answer = await call(name, { headers: JSON_TYPE, body: "{}" })
    expect(answer.status).toBe(404)
    expect(await answer.json()).toEqual({ error: `No devtools RPC ${JSON.stringify(name)}` })
  }
  expect(calls).toEqual([])
})

test("the function never sees the request's cookies or headers, only the parsed body", async () => {
  calls.length = 0
  const headers: Record<string, string> = {
    "content-type": "application/json",
    cookie: "session=secret",
    authorization: "Bearer secret",
  }
  await call("test:echo", { headers, body: JSON.stringify({ ok: true }) })
  expect(JSON.stringify(calls)).not.toContain("secret")
  expect(calls).toEqual([{ ok: true }])
})

test("a function that throws answers 500 with its message and logs it; a result that is not JSON answers 500", async () => {
  logged.length = 0
  const thrown = await call("test:throw", { headers: JSON_TYPE })
  expect(thrown.status).toBe(500)
  expect(await thrown.json()).toEqual({ error: "boom" })
  expect(logged).toEqual(["devtools RPC test:throw threw: boom"])
  const bigint = await call("test:bigint", { headers: JSON_TYPE })
  expect(bigint.status).toBe(500)
  expect(((await bigint.json()) as { error: string }).error).toStartWith(
    "devtools RPC test:bigint returned a value that is not JSON (",
  )
})
