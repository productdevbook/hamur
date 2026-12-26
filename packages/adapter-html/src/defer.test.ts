import { describe, expect, test } from "bun:test"
import { join } from "node:path"
import { documentComponents, documentFiles } from "hamur/adapter/documents"
import { currentState } from "./context.ts"
import { Await, defineLazyHydrationComponent, ErrorBoundary, onPrehydrate, read, useData } from "./index.ts"
import { render } from "./runtime/server.ts"
import { FakeElement, parseHTML } from "../../../tests/utils/fake-dom.ts"
import { readHandler } from "../../../tests/utils/server-reads.ts"

type Handler = (options: Record<string, unknown>) => {
  fetch(request: Request): Promise<Response>
  hooks: { hook(name: string, fn: (...args: never[]) => unknown): void }
}
const { createAppHandler } = (await import(join(import.meta.dir, "../../hamur/src/runtime/handler.ts"))) as {
  createAppHandler: Handler
}
const { resolveCsp } = (await import(join(import.meta.dir, "../../hamur/src/config/defaults.ts"))) as {
  resolveCsp: (value: object) => unknown
}
const { markPrerender } = (await import(join(import.meta.dir, "../../hamur/src/shared/prerender.ts"))) as {
  markPrerender: (request: Request) => Request
}

const delay = <T>(ms: number, value: T) => new Promise<T>((resolve) => setTimeout(() => resolve(value), ms))
const MANIFEST = { entry: "/_hamur/e.js", css: [], routes: {} }
const ENTRY = '<script type="module" src="/_hamur/e.js"'

/** The lazy read `run`, as the page declares it and as the build writes it. */
function lazyRead(run: () => Promise<string>) {
  const handler = readHandler(run)
  return {
    declared: read(handler as unknown as () => Promise<string>, undefined, { lazy: true }),
    record: { h: handler.id, lazy: true },
    handler: async () => handler,
  }
}

const pageRoute = (page: () => string, reads: Record<string, ReturnType<typeof lazyRead>> = {}) => ({
  name: "page",
  path: "/",
  children: [],
  component: async () => ({ default: page }),
  reads: Object.fromEntries(Object.entries(reads).map(([name, { record }]) => [name, record])),
  readHandlers: Object.fromEntries(Object.entries(reads).map(([name, { handler }]) => [name, handler])),
})

const REVIEWS = { slow: lazyRead(() => delay(60, "ready")), later: lazyRead(() => delay(120, "done")) }
function Reviews(): string {
  const { slow, later } = useData({ slow: REVIEWS.slow.declared, later: REVIEWS.later.declared })
  return `<main>${Await(slow, { fallback: "<p>Loading reviews</p>", then: (text) => `<p>${text}</p>` })}${Await(later, { fallback: "<p>Loading more</p>", then: (text) => `<p>${text}</p>` })}</main>`
}

async function chunksOf(response: Response): Promise<string[]> {
  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  const chunks: string[] = []
  for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read())
    chunks.push(decoder.decode(chunk.value, { stream: true }))
  return chunks
}

/** The app root of `html` in a fake document, with each template in its own `<template>` and each swap script run in order. */
function swapped(html: string, rootId: string): FakeElement {
  const body = new FakeElement("body")
  parseHTML(html.match(new RegExp(`<div id="${rootId}">[\\s\\S]*?</div>(?=<script)`))![0], body)
  const doc = {
    querySelector: (selector: string) =>
      body
        .descendants()
        .find(
          (node) =>
            node.localName === "template" &&
            `template[data-hamur-defer="${node.getAttribute("data-hamur-defer")}"]` === selector,
        ) ?? null,
    getElementById: (id: string) => body.descendants().find((node) => node.id === id) ?? null,
  }
  const self: Record<string, unknown> = {}
  for (const [, id, content, script] of html.matchAll(
    /<template data-hamur-defer="(hamur-d\d+)">([\s\S]*?)<\/template><script[^>]*>([\s\S]*?)<\/script>/g,
  )) {
    const template = new FakeElement("template")
    template.setAttribute("data-hamur-defer", id!)
    template.innerHTML = content!
    body.appendChild(template)
    new Function("self", "document", script!)(self, doc)
  }
  return body
}

test("a streamed html page sends each fallback in <hamur-defer> first, then each value in a template with one nonce swap script; the swap leaves the value once", async () => {
  const handler = createAppHandler({
    routes: [pageRoute(Reviews, REVIEWS)],
    adapter: { render },
    rootId: "app",
    manifest: MANIFEST,
    server: { csp: resolveCsp({}) },
    writeLine: () => {},
  })
  const chunks = await chunksOf(
    await handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } })),
  )
  const html = chunks.join("")
  const nonce = html.match(/<meta property="csp-nonce" nonce="([^"]+)">/)![1]!
  const at = (text: string) => chunks.findIndex((chunk) => chunk.includes(text))
  const fallback = at(
    '<main><hamur-defer id="hamur-d0"><p>Loading reviews</p></hamur-defer><hamur-defer id="hamur-d1"><p>Loading more</p></hamur-defer></main>',
  )
  expect(fallback).toBeGreaterThanOrEqual(0)
  expect(at('<template data-hamur-defer="hamur-d0"><p>ready</p></template>')).toBeGreaterThan(fallback)
  expect(at('<template data-hamur-defer="hamur-d1"><p>done</p></template>')).toBeGreaterThan(
    at('<template data-hamur-defer="hamur-d0">'),
  )
  expect(html.indexOf("<template")).toBeGreaterThan(html.indexOf(ENTRY))
  const scripts = [...html.matchAll(/<\/template><script nonce="([^"]+)">([\s\S]*?)<\/script>/g)]
  expect(scripts.map(([, value]) => value)).toEqual([nonce, nonce])
  expect(scripts[0]![2]!.startsWith("self.__hamur_swap=function")).toBe(true)
  expect(scripts[0]![2]!.endsWith('self.__hamur_swap("hamur-d0")')).toBe(true)
  expect(scripts[1]![2]).toBe('self.__hamur_swap("hamur-d1")')
  expect(html.endsWith("</script></body></html>")).toBe(true)

  const body = swapped(html, "app")
  expect(body.textContent).toBe("readydone")
  expect(
    body.descendants().filter((node) => node.localName === "hamur-defer" || node.localName === "template"),
  ).toEqual([])
})

for (const mode of ["stream", "prerender"]) {
  test(`a lazy component first rendered in Await loads before the ${mode} sends its content`, async () => {
    const Lazy = defineLazyHydrationComponent("never", async () => ({ default: () => "<b>deferred</b>" }))
    const Page = () => Await(Promise.resolve("ready"), { then: () => Lazy({}) })
    const handler = createAppHandler({
      routes: [pageRoute(Page)],
      adapter: { render },
      rootId: "app",
      manifest: MANIFEST,
      writeLine: () => {},
    })
    const request = new Request("http://localhost/", { headers: { accept: "text/html" } })
    const response = await handler.fetch(mode === "stream" ? request : markPrerender(request))
    const html = await response.text()
    expect(html).toContain("<b>deferred</b></hamur-hydrate>")
    expect(html.includes("<template data-hamur-defer")).toBe(mode === "stream")
  })
}

describe("a document in a deferred part whose component is not loaded yet", () => {
  const handlerOf = (load: () => Promise<{ default: () => string }>, rules: object = {}, options: object = {}) => {
    const files = documentFiles({ alert: load })
    const Page = () =>
      `<main>${Await(delay(20, "ready"), {
        fallback: "<p>Loading</p>",
        then: () => {
          const { components, loading } = documentComponents<() => string>(
            currentState()!.app,
            ["root", {}, ["alert", {}]],
            files,
            undefined,
          )
          return loading ? "" : components.alert!()
        },
      })}</main>`
    const logged: string[] = []
    const handler = createAppHandler({
      routes: [pageRoute(Page)],
      adapter: { render },
      rootId: "app",
      manifest: MANIFEST,
      routeRules: { "/": rules },
      writeLine: (_level: string, line: string) => void logged.push(line),
      ...options,
    })
    const html = async (signal?: AbortSignal) =>
      (await handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" }, signal }))).text()
    return { html, logged }
  }
  const alert = async () => {
    await delay(10, undefined)
    return { default: () => "<aside>alert</aside>" }
  }

  test("a streamed part waits for the file", async () => {
    expect(await handlerOf(alert).html()).toContain(
      '<template data-hamur-defer="hamur-d0"><aside>alert</aside></template>',
    )
  })

  test("an answer sent whole waits for the file", async () => {
    expect(await handlerOf(alert, { stream: false }).html()).toContain("<main><aside>alert</aside></main>")
  })

  test("a file that never loads leaves the fallback after app.streamTimeout, streamed or sent whole", async () => {
    for (const rules of [{}, { stream: false }]) {
      const { html } = handlerOf(() => new Promise(() => {}), rules, { streamTimeout: 100 })
      const answer = await html()
      expect(answer).toContain("<p>Loading</p>")
      expect(answer).toEndWith("</body></html>")
      expect(answer).not.toContain("<template")
    }
  })

  test("an aborted request ends the wait for a file", async () => {
    for (const rules of [{}, { stream: false }]) {
      const asked = Promise.withResolvers<void>()
      const load = () => (asked.resolve(), new Promise<never>(() => {}))
      // The default app.streamTimeout (10 s) is longer than this test may take.
      const { html } = handlerOf(load, rules)
      const controller = new AbortController()
      const answer = html(controller.signal).catch(() => "aborted")
      await asked.promise
      controller.abort()
      await answer
    }
  })

  test("a file that fails leaves the fallback and is logged", async () => {
    const { html, logged } = handlerOf(() => Promise.reject(new Error("alert broke")))
    const answer = await html()
    expect(answer).toContain("<p>Loading</p>")
    expect(answer).not.toContain("<template")
    expect(logged.join("\n")).toContain("alert broke")
  })
})

test("an onPrehydrate in a streamed deferred part writes its nonce script after its element inside the part's template", async () => {
  const reads = { slow: lazyRead(() => delay(40, "ready")) }
  const Page = () => {
    const { slow } = useData({ slow: reads.slow.declared })
    return `<main>${Await(slow, { fallback: "<p>Loading</p>", then: (text) => `<p ${onPrehydrate((el) => void (el.textContent += "!"))}>${text}</p>` })}</main>`
  }
  const handler = createAppHandler({
    routes: [pageRoute(Page, reads)],
    adapter: { render },
    rootId: "app",
    manifest: MANIFEST,
    server: { csp: resolveCsp({}) },
    writeLine: () => {},
  })
  const html = (
    await chunksOf(await handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } })))
  ).join("")
  const nonce = html.match(/<meta property="csp-nonce" nonce="([^"]+)">/)![1]!
  const [, part] = html.match(/<template data-hamur-defer="hamur-d0">([\s\S]*?)<\/template>/)!
  const [, scriptNonce, script] = part!.match(
    /^<p data-hamur-p="p0">ready<\/p><script nonce="([^"]+)">([\s\S]*)<\/script>$/,
  )!
  expect(scriptNonce).toBe(nonce)
  expect(script).toEndWith(`)(e)})(document.querySelector("[data-hamur-p=p0]"))`)
})

test("an answer sent whole (a bot, the prerender) renders each value in place, a read's and the page's own, with no placeholder or swap", async () => {
  const Page = () =>
    `<main>${Reviews()}${Await(delay(30, "own"), { fallback: "<p>Loading own</p>", then: (text) => `<p>${text}</p>` })}</main>`
  const handler = createAppHandler({
    routes: [pageRoute(Page, REVIEWS)],
    adapter: { render },
    rootId: "app",
    manifest: MANIFEST,
    writeLine: () => {},
  })
  const page = () =>
    new Request("http://localhost/", { headers: { accept: "text/html", "user-agent": "facebookexternalhit/1.1" } })
  for (const request of [
    page(),
    markPrerender(new Request("http://localhost/", { headers: { accept: "text/html" } })),
  ]) {
    const html = await (await handler.fetch(request)).text()
    expect(html).toContain("<main><main><p>ready</p><p>done</p></main><p>own</p></main>")
    expect(html).not.toContain("hamur-defer")
    expect(html).not.toContain("__hamur_swap")
  }
})

test("a late rejection with no error keeps the fallback and is logged masked; a value past app.streamTimeout renders error with the 504; the stream then ends", async () => {
  const lines: string[] = []
  const reads = {
    bad: lazyRead(() => new Promise<string>((_, reject) => setTimeout(() => reject(new Error("secret detail")), 30))),
  }
  const Page = () => {
    const { bad } = useData({ bad: reads.bad.declared })
    const never = new Promise<string>(() => {})
    return `<main>${Await(bad, { fallback: "<p>Loading bad</p>", then: (text) => `<p>${text}</p>` })}${Await(never, { fallback: "<p>Loading never</p>", then: (text) => text, error: (error) => `<p>${error.message}</p>` })}</main>`
  }
  const handler = createAppHandler({
    routes: [pageRoute(Page, reads)],
    adapter: { render },
    rootId: "app",
    manifest: MANIFEST,
    streamTimeout: 150,
    writeLine: (_level: string, line: string) => void lines.push(line),
  })
  const start = performance.now()
  const html = (
    await chunksOf(await handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } })))
  ).join("")
  // real clock: app.streamTimeout (150 ms) is the behaviour under test; the bound is over ten times it
  expect(performance.now() - start).toBeLessThan(2000)
  expect(html).not.toContain('data-hamur-defer="hamur-d0"')
  expect(html).not.toContain("secret detail")
  expect(lines.join("\n")).toContain("secret detail")
  expect(html).toContain('<template data-hamur-defer="hamur-d1"><p>Deferred value timed out</p></template>')
  expect(html.endsWith("</script></body></html>")).toBe(true)
  expect(swapped(html, "app").textContent).toBe("Loading badDeferred value timed out")
})

const own = (ms: number) =>
  Await(delay(ms, "own"), { fallback: "<p>Loading own</p>", then: (text) => `<p>${text}</p>` })

test("the placeholder id is reserved, so an app element with id d0 is left alone by the swap", async () => {
  const Page = () => `<main><section id="d0">app</section>${own(20)}</main>`
  const handler = createAppHandler({
    routes: [pageRoute(Page)],
    adapter: { render },
    rootId: "app",
    manifest: MANIFEST,
    writeLine: () => {},
  })
  const html = await (
    await handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
  ).text()
  expect(html).toContain('<hamur-defer id="hamur-d0"><p>Loading own</p></hamur-defer>')
  const body = swapped(html, "app")
  expect(body.textContent).toBe("appown")
  expect(body.descendants().find((node) => node.id === "d0")?.textContent).toBe("app")
})

test("the html render stays a string: a page with nothing deferred keeps content-length and render:html sees its body; a deferred page's body is a string too", async () => {
  const seen: string[] = []
  const handler = createAppHandler({
    routes: [pageRoute(() => "<main>plain</main>")],
    adapter: { render },
    rootId: "app",
    manifest: MANIFEST,
    writeLine: () => {},
  })
  handler.hooks.hook("render:html", (parts: { body: string }) => void seen.push(parts.body))
  using server = Bun.serve({ port: 0, fetch: (request) => handler.fetch(request) })
  const response = await fetch(server.url, { headers: { accept: "text/html" } })
  const text = await response.text()
  expect(response.headers.get("content-length")).toBe(String(new TextEncoder().encode(text).byteLength))
  expect(seen.join("")).toContain("<main>plain</main>")
  const result = await render({
    url: new URL("http://localhost/"),
    route: {
      name: "page",
      path: "/",
      fullPath: "/",
      params: {},
      query: {},
      search: {},
      hash: "",
      meta: {},
      matched: [],
    },
    tree: { components: [{ id: "page", component: () => own(20) }] },
    payload: {},
    head: {} as never,
    app: {} as never,
    stream: true,
    baseURL: "/",
    href: (to) => String(to),
  } as Parameters<typeof render>[0])
  expect(typeof result.body).toBe("string")
  expect(result.deferred?.map((part) => part.id)).toEqual([0])
})

test("an ErrorBoundary that catches drops the parts of its children, so no template is written for them", async () => {
  const Page = () =>
    `<main>${ErrorBoundary({
      children: () =>
        `${own(20)}${(() => {
          throw new Error("child failed")
        })()}`,
      fallback: () => "<p>caught</p>",
    })}${own(30)}</main>`
  const handler = createAppHandler({
    routes: [pageRoute(Page)],
    adapter: { render },
    rootId: "app",
    manifest: MANIFEST,
    writeLine: () => {},
  })
  const html = await (
    await handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
  ).text()
  expect(html).toContain('<main><p>caught</p><hamur-defer id="hamur-d0"><p>Loading own</p></hamur-defer></main>')
  expect([...html.matchAll(/<template data-hamur-defer="([^"]+)">/g)].map((match) => match[1])).toEqual(["hamur-d0"])
  expect(swapped(html, "app").textContent).toBe("caughtown")
})

test("a render with stream false (a stream: false rule, a restoring form answer, a script-free page) waits for each value and writes it in place", async () => {
  const Page = () => `<main>${own(20)}</main>`
  const handler = createAppHandler({
    routes: [pageRoute(Page)],
    adapter: { render },
    rootId: "app",
    manifest: MANIFEST,
    routeRules: { "/": { stream: false } },
    writeLine: () => {},
  })
  const html = await (
    await handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
  ).text()
  expect(html).toContain("<main><p>own</p></main>")
  expect(html).not.toContain("hamur-defer")
  expect(html).not.toContain("__hamur_swap")
})
