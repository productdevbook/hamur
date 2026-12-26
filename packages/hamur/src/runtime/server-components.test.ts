import { expect, test } from "bun:test"
import { createHead } from "../app/head.ts"
import { createEvent } from "../server/event.ts"
import { stringify } from "../shared/serialize.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import {
  mergeHeadInputs,
  recordingHead,
  serverComponentBody,
  serverComponentInput,
  serverComponentNameOf,
} from "./server-components.ts"
import { createAppHandler } from "./handler.ts"

const schema = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate: (value: unknown) =>
      typeof (value as { code?: unknown }).code === "string"
        ? { value }
        : { issues: [{ message: "code must be a string", path: [{ key: "code" }] }] },
  },
}
const get = (props?: string, maxBodySize?: number) =>
  createEvent(
    new Request(
      `http://localhost/_hamur/components/Highlight${props === undefined ? "" : `?props=${encodeURIComponent(props)}`}`,
    ),
    maxBodySize ? { maxBodySize } : {},
  )

test("the name is the path below /_hamur/components/", () => {
  expect(serverComponentNameOf("/_hamur/components/CodeHighlight")).toBe("CodeHighlight")
  expect(serverComponentNameOf("/_hamur/fn/x")).toBeUndefined()
  expect(serverComponentNameOf(undefined)).toBeUndefined()
})

test("props come from the query of a GET and the body of a POST, {} without either", async () => {
  const text = stringify({ code: "x", at: new Date(5) }, "props")
  expect(await serverComponentInput(get(text), "Highlight", { default: null }, false)).toEqual({
    code: "x",
    at: new Date(5),
  })
  expect(await serverComponentInput(get(), "Highlight", { default: null }, false)).toEqual({})
  const post = createEvent(new Request("http://localhost/_hamur/components/Highlight", { method: "POST", body: text }))
  expect(await serverComponentInput(post, "Highlight", { default: null }, false)).toEqual({
    code: "x",
    at: new Date(5),
  })
})

test("a text that is not a serialized plain object answers 400, a text over the body limit 413", async () => {
  for (const text of ["{", "[1]", "null", '"x"']) {
    await expect(serverComponentInput(get(text), "Highlight", { default: null }, false)).rejects.toMatchObject({
      status: 400,
      message: "Invalid props for server-only component Highlight",
    })
  }
  await expect(
    serverComponentInput(get(JSON.stringify({ code: "x".repeat(200) }), 100), "Highlight", { default: null }, false),
  ).rejects.toMatchObject({ status: 413 })
})

test("back-references, other serializer tags and deep nesting answer 400; no app reviver runs", async () => {
  const deep = `${'{"a":'.repeat(80)}1${"}".repeat(80)}`
  const refused = [
    '{"a":["$R",0]}',
    '{"a":[1],"b":["$R",1]}',
    '{"a":["$X","(a+)+$",""]}',
    '{"a":["$B","123"]}',
    '{"a":["$E",{"name":"Error","message":"x"}]}',
    '{"a":["$Q",0,0,1]}',
    '{"a":["$P","Money",1]}',
    '{"a":["$Y","AA=="]}',
    '{"a":["$D","x"]}',
    '{"a":["$M",1]}',
    deep,
  ]
  for (const text of refused) {
    await expect(serverComponentInput(get(text), "Highlight", { default: null }, false), text).rejects.toMatchObject({
      status: 400,
      message: "Invalid props for server-only component Highlight",
    })
  }
  const kept = stringify(
    {
      a: undefined,
      n: NaN,
      i: -Infinity,
      z: -0,
      d: new Date(1),
      u: new URL("https://x.test/"),
      m: new Map([["k", 1]]),
      s: new Set([1]),
      l: ["$x"],
    },
    "props",
  )
  expect(await serverComponentInput(get(kept), "Highlight", { default: null }, false)).toEqual({
    a: undefined,
    n: NaN,
    i: -Infinity,
    z: -0,
    d: new Date(1),
    u: new URL("https://x.test/"),
    m: new Map([["k", 1]]),
    s: new Set([1]),
    l: ["$x"],
  })
})

test("a __proto__ key stays an own property of the props", async () => {
  const props = await serverComponentInput(
    get('{"__proto__":{"polluted":true},"code":"x"}'),
    "Highlight",
    { default: null },
    false,
  )
  expect(Object.getPrototypeOf(props)).toBe(Object.prototype)
  expect(({} as { polluted?: unknown }).polluted).toBeUndefined()
  expect(Object.hasOwn(props, "__proto__")).toBe(true)
})

test("propsSchema answers 400 on invalid props, with the issues in dev only", async () => {
  const module = { default: null, propsSchema: schema }
  expect(await serverComponentInput(get('{"code":"x"}'), "Highlight", module, false)).toEqual({ code: "x" })
  await expect(serverComponentInput(get('{"code":1}'), "Highlight", module, false)).rejects.toMatchObject({
    status: 400,
    message: "Invalid props for server-only component Highlight",
  })
  await expect(serverComponentInput(get('{"code":1}'), "Highlight", module, true)).rejects.toMatchObject({
    status: 400,
    data: { issues: [{ path: ["code"], message: "code must be a string" }] },
  })
  await expect(serverComponentInput(get("{}"), "Highlight", { default: null, propsSchema: {} }, false)).rejects.toThrow(
    diagnostic("HAMUR_E2090", "propsSchema of server-only component Highlight must be a Standard Schema"),
  )
})

test("components and islands under one caching rule are each stored and answered as themselves", async () => {
  const table = new Map(
    ["Stock", "Price"].map((name) => [name, async () => ({ default: () => `<p>${name}</p>` })] as const),
  )
  const adapter = {
    render: async (ctx: { tree: { components: Array<{ component: () => string }> } }) => ({
      body: ctx.tree.components.at(-1)!.component(),
    }),
  }
  const handler = createAppHandler({
    routes: [],
    adapter: adapter as never,
    rootId: "r",
    baseURL: "/shop/",
    serverComponents: table,
    serverIslands: table,
    routeRules: { "/_hamur/**": { swr: 60 } },
    server: { logLevel: "silent", cache: { statusHeader: true } },
  } as never)
  for (const endpoint of ["components", "islands"])
    for (const status of ["MISS", "HIT"])
      for (const name of ["Stock", "Price"]) {
        const response = await handler.fetch(new Request(`http://localhost/shop/_hamur/${endpoint}/${name}`))
        const { html } = (await response.json()) as { html: string }
        expect([endpoint, name, response.headers.get("x-hamur-cache"), html]).toEqual([
          endpoint,
          name,
          status,
          `<p>${name}</p>`,
        ])
      }
})

test("the answer's head is what the component pushed, merged in push order", () => {
  const recorded = recordingHead(createHead())
  expect(recorded.input()).toBeUndefined()
  recorded.head.push({ title: "A", meta: [{ name: "a", content: "1" }], htmlAttrs: { lang: "en" } })
  recorded.head.push({ title: "B", meta: [{ name: "b", content: "2" }], htmlAttrs: { dir: "ltr" } })
  expect(recorded.input()).toEqual({
    title: "B",
    meta: [
      { name: "a", content: "1" },
      { name: "b", content: "2" },
    ],
    htmlAttrs: { lang: "en", dir: "ltr" },
  })
  expect(mergeHeadInputs([])).toBeUndefined()
})

test("the answer's head follows a patch and a dispose of a pushed entry", () => {
  const recorded = recordingHead(createHead())
  const first = recorded.head.push({ title: "A" })
  const second = recorded.head.push({ meta: [{ name: "b", content: "2" }] })
  first.patch({ title: "C" })
  expect(recorded.input()).toEqual({ title: "C", meta: [{ name: "b", content: "2" }] })
  second.dispose()
  second.patch({ title: "D" })
  expect(recorded.input()).toEqual({ title: "C" })
})

test("the answer text escapes < so no HTML parser reads a tag in it", () => {
  const text = serverComponentBody("<script>alert(1)</script>", [], undefined)
  expect(text).not.toContain("<")
  expect(JSON.parse(text)).toEqual({ html: "<script>alert(1)</script>", css: [] })
})
