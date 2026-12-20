import { afterEach, expect, test } from "bun:test"
import { createAppContext, normalizeRuntimeApp } from "./app.ts"
import { createHead } from "./head.ts"
import {
  fetchServerComponent,
  fetchServerPage,
  serverComponentAttributes,
  serverComponentProps,
  setServerPageHTML,
  takeServerHTML,
} from "./server-component.ts"
import { readServerHTML } from "./server-html-root.ts"
import { createState } from "./state.ts"
import { parse } from "../shared/serialize.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

const realFetch = globalThis.fetch
const realParser = (globalThis as { DOMParser?: unknown }).DOMParser
afterEach(() => {
  globalThis.fetch = realFetch
  ;(globalThis as { DOMParser?: unknown }).DOMParser = realParser
})

/** Enough of `DOMParser` for a document whose `hamur-component` elements do not nest. */
class ComponentParser {
  parseFromString(text: string) {
    const elements = [
      ...text.matchAll(
        /(<noscript>)?<hamur-component name="([^"]*)"[^>]*data-hamur-page=""[^>]*>([\s\S]*?)<\/hamur-component>/g,
      ),
    ].map(([, hidden, name, innerHTML]) => ({
      getAttribute: () => name!,
      innerHTML: innerHTML!,
      parentElement: { closest: () => (hidden ? {} : null) },
    }))
    return { querySelectorAll: () => elements }
  }
}

const appAt = (baseURL = "/") =>
  createAppContext({
    state: createState(),
    config: { public: {}, runtimeApp: normalizeRuntimeApp({ baseURL }) },
    head: createHead(),
  })

test("props are the serializer's text, which the endpoint reads back", () => {
  const when = new Date(0)
  const text = serverComponentProps("Highlight", { code: "a < b", at: when, tags: new Set(["x"]) })
  expect(parse(text)).toEqual({ code: "a < b", at: when, tags: new Set(["x"]) })
  expect(text).not.toContain("<")
})

test("a prop the serializer refuses fails with its name, children fail before any prop", () => {
  expect(() => serverComponentProps("Highlight", { code: "x", onClick: () => {} })).toThrow(
    'Prop "onClick" of Highlight.server cannot be serialized',
  )
  expect(() => serverComponentProps("CodeHighlight", { code: "x", onClick: () => {} }, true)).toThrow(
    diagnostic("HAMUR_E3065", "CodeHighlight.server takes no children; pass data as props"),
  )
})

test("a prop the endpoint would refuse fails on the render that writes it", () => {
  const shared = { x: 1 }
  expect(() => serverComponentProps("Highlight", { code: "x", a: shared, b: shared })).toThrow(
    'Prop "b" of Highlight.server cannot be serialized',
  )
  expect(() => serverComponentProps("Highlight", { code: "x", pattern: /a+/ })).toThrow(
    'Prop "pattern" of Highlight.server cannot be serialized',
  )
  expect(() => serverComponentProps("Highlight", { big: 1n })).toThrow(
    'Prop "big" of Highlight.server cannot be serialized',
  )
})

test("the server HTML is read by uid on the first take, once, and taken once", () => {
  const app = appAt()
  const elements = [
    { uid: "a", innerHTML: "<pre>one</pre>" },
    { uid: "b", innerHTML: "<pre>two</pre>" },
  ]
  let queries = 0
  readServerHTML(app, {
    querySelectorAll: () => (queries++, elements.map(({ uid, innerHTML }) => ({ getAttribute: () => uid, innerHTML }))),
  } as unknown as ParentNode)
  expect(queries).toBe(0)
  expect(takeServerHTML(app, "a")).toBe("<pre>one</pre>")
  expect(takeServerHTML(app, "a")).toBeUndefined()
  expect(takeServerHTML(app, "b")).toBe("<pre>two</pre>")
  expect(queries).toBe(1)
  expect(takeServerHTML(appAt(), "a")).toBeUndefined()
})

test("elements of one uid hand their HTML out one by one in document order, then nothing", () => {
  const app = appAt()
  const elements = [
    { uid: "a", innerHTML: "<pre>first</pre>" },
    { uid: "b", innerHTML: "<pre>other</pre>" },
    { uid: "a", innerHTML: "<pre>second</pre>" },
  ]
  readServerHTML(app, {
    querySelectorAll: () => elements.map(({ uid, innerHTML }) => ({ getAttribute: () => uid, innerHTML })),
  } as unknown as ParentNode)
  expect(takeServerHTML(app, "a")).toBe("<pre>first</pre>")
  expect(takeServerHTML(app, "a")).toBe("<pre>second</pre>")
  expect(takeServerHTML(app, "a")).toBeUndefined()
  expect(takeServerHTML(app, "b")).toBe("<pre>other</pre>")
})

test("a short props text is a GET below baseURL, a long one a POST with the text as the body", async () => {
  const asked: Array<{ url: string; method: string; body?: string }> = []
  globalThis.fetch = (async (input: string, init: RequestInit = {}) => {
    asked.push({
      url: String(input),
      method: init.method ?? "GET",
      ...(typeof init.body === "string" ? { body: init.body } : {}),
    })
    return Response.json({ html: "<pre>x</pre>", css: [], head: { title: "T" } })
  }) as unknown as typeof fetch
  const app = appAt("/base")
  const short = serverComponentProps("Highlight", { code: "x" })
  expect(await fetchServerComponent(app, "Highlight", short)).toEqual({ html: "<pre>x</pre>", head: { title: "T" } })
  const long = serverComponentProps("Highlight", { code: "x".repeat(3000) })
  await fetchServerComponent(app, "Highlight", long)
  expect(asked).toEqual([
    { url: `/base/_hamur/components/Highlight?props=${encodeURIComponent(short)}`, method: "GET" },
    { url: "/base/_hamur/components/Highlight", method: "POST", body: long },
  ])
})

test("a failed answer rejects with its status and message", async () => {
  globalThis.fetch = (async () =>
    Response.json(
      { status: 404, message: "Unknown server-only component Nope" },
      { status: 404 },
    )) as unknown as typeof fetch
  await expect(fetchServerComponent(appAt(), "Nope", "{}")).rejects.toMatchObject({
    status: 404,
    message: "Unknown server-only component Nope",
  })
})

test("a page wrapper takes the markup its document gave on every mount, before any uid", () => {
  const app = appAt()
  readServerHTML(app, {
    querySelectorAll: () => [{ getAttribute: () => "u1", innerHTML: "<h1>Hydrated</h1>" }],
  } as unknown as ParentNode)
  expect(takeServerHTML(app, "u1", "page:terms")).toBe("<h1>Hydrated</h1>")
  expect(takeServerHTML(app, "u2", "page:terms")).toBe("<h1>Hydrated</h1>")
  setServerPageHTML(app, "terms", "<h1>Fetched</h1>")
  expect(takeServerHTML(app, "u1", "page:terms")).toBe("<h1>Fetched</h1>")
  expect(takeServerHTML(app, "u3", "page:terms")).toBe("<h1>Fetched</h1>")
  expect(takeServerHTML(app, "u3", "Highlight")).toBeUndefined()
  expect(takeServerHTML(appAt(), "u1", "page:terms")).toBeUndefined()
})

test("fetchServerPage asks for the document as HTML and takes the page's hamur-component", async () => {
  ;(globalThis as { DOMParser?: unknown }).DOMParser = ComponentParser
  const asked: Array<{ url: string; accept: string | null; redirect?: string }> = []
  const document =
    '<html><body><noscript><hamur-component name="page:terms" data-hamur-page="">Forged</hamur-component></noscript><hamur-component name="page:terms" uid="c1"><h1>Component</h1></hamur-component><hamur-component name="page:terms" uid="r1" data-hamur-page=""><h1>Terms</h1></hamur-component></body></html>'
  const fetcher = async (input: string, init?: RequestInit) => {
    asked.push({
      url: input,
      accept: new Headers(init?.headers).get("accept"),
      ...(init?.redirect ? { redirect: init.redirect } : {}),
    })
    return new Response(document, { headers: { "content-type": "text/html; charset=utf-8" } })
  }
  expect(await fetchServerPage("http://localhost/terms?x=1", "terms", undefined, fetcher)).toBe("<h1>Terms</h1>")
  expect(asked).toEqual([{ url: "http://localhost/terms?x=1", accept: "text/html", redirect: "manual" }])
  expect(await fetchServerPage("http://localhost/terms", "other", undefined, fetcher)).toBeUndefined()
})

test("an answer that is not the page's document leaves the navigation to a document load", async () => {
  ;(globalThis as { DOMParser?: unknown }).DOMParser = ComponentParser
  const page = '<hamur-component name="page:terms" uid="r1" data-hamur-page=""><h1>Terms</h1></hamur-component>'
  expect(
    await fetchServerPage(
      "http://localhost/terms",
      "terms",
      undefined,
      async () => new Response(page, { headers: { "content-type": "text/html" } }),
    ),
  ).toBe("<h1>Terms</h1>")
  const html = { "content-type": "text/html" }
  const redirected = new Response(null, { status: 200 })
  Object.defineProperty(redirected, "type", { value: "opaqueredirect" })
  for (const response of [
    redirected,
    new Response(page, { status: 404, headers: html }),
    Response.json({ html: page }),
  ]) {
    expect(await fetchServerPage("http://localhost/terms", "terms", undefined, async () => response)).toBeUndefined()
  }
})

test("only a page wrapper carries data-hamur-page, and a page name is never fetched from the components endpoint", async () => {
  expect(serverComponentAttributes("page:terms")).toEqual({ "data-hamur-page": "" })
  expect(serverComponentAttributes("Highlight")).toEqual({})
  let fetched = 0
  globalThis.fetch = (async () => (fetched++, Response.json({ html: "" }))) as unknown as typeof fetch
  await expect(fetchServerComponent(appAt(), "page:terms", "{}")).rejects.toMatchObject({
    status: 500,
    message: "The server-only page terms has no server markup; a route rule turned its server render off for this URL",
  })
  expect(fetched).toBe(0)
})
