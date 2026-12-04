import { afterEach, expect, test } from "bun:test"
import { configureAppKey, createAppKey } from "../server/crypto/app-key.ts"
import { stringify } from "../shared/serialize.ts"
import { setHeader } from "../server/utils.ts"
import { defineHandler } from "./function.ts"
import { createAppHandler } from "./handler.ts"
import { sealServerIslandProps } from "./server-islands.ts"

const manifest = { entry: "/_hamur/e.js", css: [], routes: {} }
const current = new Bun.CryptoHasher("sha256").update(JSON.stringify(manifest)).digest("hex").slice(0, 16)
const OLD = "00000000000000aa"
const silent = { dev: false, warn: () => {} }
const text = stringify({ item: "tea" }, "props")

const adapter = {
  async render(ctx: { tree: { components: Array<{ component: unknown; props?: Record<string, unknown> }> } }) {
    const entry = ctx.tree.components.at(-1)!
    return {
      body:
        typeof entry.component === "function" ? String(await entry.component(entry.props ?? {}, ctx)) : "<main></main>",
    }
  },
}

const KNOWN = "0123456789abcdef"
const GONE = "fedcba9876543210"

function make(dev = false) {
  const fn = defineHandler({ handler: (value: string) => value })
  const handler = createAppHandler({
    routes: [],
    adapter: adapter as never,
    rootId: "r",
    manifest,
    dev,
    serverMiddleware: [
      {
        name: "cors",
        handler: async () =>
          ({
            default: (event: never) => void setHeader(event, "access-control-allow-origin", "https://app.example"),
          }) as never,
      },
    ],
    serverFunctions: new Map([
      [KNOWN, { name: "echo", label: "echo.ts#echo", method: fn.method, load: async () => fn }],
    ]),
    serverComponents: new Map([["Card", async () => ({ default: () => "<p>card</p>" })]]),
    serverIslands: new Map([["Cart", async () => ({ default: () => "<p>cart</p>" })]]),
    server: { logLevel: "silent" },
  } as never)
  configureAppKey(createAppKey(), silent)
  return (path: string, build?: string, init: RequestInit = {}) =>
    handler.fetch(
      new Request(`http://localhost${path}`, {
        ...init,
        headers: {
          accept: "application/json",
          ...(build === undefined ? {} : { "x-hamur-build": build }),
          ...(init.headers as Record<string, string> | undefined),
        },
      }),
    )
}

afterEach(() => configureAppKey(undefined, silent))

const post = (body: unknown): RequestInit => ({
  method: "POST",
  body: JSON.stringify(body),
  headers: { "content-type": "application/json" },
})

async function expectSkew(answer: Response): Promise<void> {
  expect(answer.status).toBe(409)
  expect(answer.headers.get("content-type")).toBe("application/json")
  expect(answer.headers.get("x-hamur-build")).toBe(current)
  expect(answer.headers.has("x-hamur-fn")).toBe(false)
  expect(await answer.text()).toBe('{"reload":true}')
}

test('a client of another build asking for a server component or an island the server lacks gets 409 {"reload":true}', async () => {
  const at = make()
  await expectSkew(await at("/_hamur/components/Gone", OLD))
  await expectSkew(await at("/_hamur/components/Gone", OLD, post({ props: "{}" })))
  await expectSkew(await at("/_hamur/islands/Gone", OLD))
  await expectSkew(await at("/_hamur/islands/Gone", OLD, post({})))
})

test("island props sealed for another build, or that do not open at all, answer 409 to a client of another build", async () => {
  const at = make()
  const sealed = await sealServerIslandProps("Cart", OLD, text)
  await expectSkew(await at(`/_hamur/islands/Cart?p=${encodeURIComponent(sealed)}`, OLD))
  await expectSkew(await at("/_hamur/islands/Cart", OLD, post({ p: sealed })))
  await expectSkew(await at("/_hamur/islands/Cart?p=x", OLD))
})

test("the same requests with the server's id, or with no or an empty header, keep their 404 and 400", async () => {
  const at = make()
  const sealed = await sealServerIslandProps("Cart", OLD, text)
  for (const build of [undefined, current, "", "  "]) {
    const answers = [
      await at("/_hamur/components/Gone", build),
      await at("/_hamur/islands/Gone", build),
      await at(`/_hamur/islands/Cart?p=${encodeURIComponent(sealed)}`, build),
    ]
    expect(answers.map((answer) => answer.status)).toEqual([404, 404, 400])
    expect(answers.map((answer) => answer.headers.get("x-hamur-build"))).toEqual([current, current, current])
  }
})

test("what the server can serve runs normally for a client of another build", async () => {
  const at = make()
  const sealed = await sealServerIslandProps("Cart", current, text)
  const answers = [
    await at("/_hamur/components/Card", OLD),
    await at("/_hamur/islands/Cart", OLD),
    await at(`/_hamur/islands/Cart?p=${encodeURIComponent(sealed)}`, OLD),
  ]
  expect(answers.map((answer) => answer.status)).toEqual([200, 200, 200])
  expect(((await answers[1]!.json()) as { html: string }).html).toContain("cart")
})

test("a bad island body stays 400 for a client of another build", async () => {
  const at = make()
  expect(
    (
      await at("/_hamur/islands/Cart", OLD, {
        method: "POST",
        body: "{",
        headers: { "content-type": "application/json" },
      })
    ).status,
  ).toBe(400)
})

test("hamur dev never answers the 409", async () => {
  const at = make(true)
  const sealed = await sealServerIslandProps("Cart", OLD, text)
  const answers = [
    await at("/_hamur/components/Gone", OLD),
    await at("/_hamur/islands/Gone", OLD),
    await at(`/_hamur/islands/Cart?p=${encodeURIComponent(sealed)}`, OLD),
  ]
  expect(answers.map((answer) => answer.status)).toEqual([404, 404, 400])
})

const get = (at: ReturnType<typeof make>, id: string, build?: string) =>
  at(`/_hamur/fn/${id}?input=${encodeURIComponent('"x"')}`, build)
const call = (at: ReturnType<typeof make>, id: string, build?: string) => at(`/_hamur/fn/${id}`, build, post("x"))

test('an unknown function id asked by a client of another build answers 409 {"reload":true} with x-hamur-fn: reload', async () => {
  const answer = await call(make(), GONE, OLD)
  expect(answer.status).toBe(409)
  expect(answer.headers.get("content-type")).toBe("application/json")
  expect(answer.headers.get("x-hamur-build")).toBe(current)
  expect(answer.headers.get("x-hamur-fn")).toBe("reload")
  expect(answer.headers.get("cache-control")).toBe("no-store")
  expect(await answer.text()).toBe('{"reload":true}')
})

test("the same unknown id from the current build, with no header or a blank one answers 404", async () => {
  const at = make()
  for (const build of [current, undefined, "", "  "]) {
    const answer = await call(at, GONE, build)
    expect(answer.status).toBe(404)
    expect(answer.headers.get("x-hamur-build")).toBe(current)
  }
})

test("a known function id from another build runs normally and carries the server's build id", async () => {
  const answer = await call(make(), KNOWN, OLD)
  expect(answer.status).toBe(200)
  expect(answer.headers.get("x-hamur-fn")).toBe("value")
  expect(answer.headers.get("x-hamur-build")).toBe(current)
  expect(await answer.json()).toEqual({ value: "x" })
})

test("hamur dev answers 404 for an unknown function id of another build", async () => {
  expect((await call(make(true), GONE, OLD)).status).toBe(404)
})

test("a GET of an unknown id from another build answers 409 too", async () => {
  const answer = await get(make(), GONE, OLD)
  expect(answer.status).toBe(409)
  expect(answer.headers.get("x-hamur-fn")).toBe("reload")
  expect((await get(make(), GONE, current)).status).toBe(404)
})

test("a header set by server middleware survives on the 409 of the three endpoints, which stays no-store", async () => {
  const at = make()
  for (const answer of [
    await call(at, GONE, OLD),
    await at("/_hamur/components/Gone", OLD),
    await at("/_hamur/islands/Gone", OLD),
  ]) {
    expect(answer.status).toBe(409)
    expect(answer.headers.get("access-control-allow-origin")).toBe("https://app.example")
    expect(answer.headers.get("cache-control")).toBe("no-store")
  }
})
