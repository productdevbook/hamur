import { expect, test } from "bun:test"
import { join } from "node:path"
import { Suspense, createElement, use } from "react"
import { ErrorBoundary, setResponseStatus, useAsyncData, useResponseHeader } from "./index.ts"
import { render } from "./runtime/server.ts"
import { diagnostic } from "hamur/kit"

type Handler = (options: Record<string, unknown>) => { fetch(request: Request): Promise<Response> }
const { createAppHandler } = (await import(join(import.meta.dir, "../../hamur/src/runtime/handler.ts"))) as {
  createAppHandler: Handler
}
const { redirect } = (await import(join(import.meta.dir, "../../hamur/src/app/redirect.ts"))) as {
  redirect: (to: string) => unknown
}
const { defineHandler } = (await import(join(import.meta.dir, "../../hamur/src/runtime/function.ts"))) as {
  defineHandler: (options: Record<string, unknown>) => never
}
const { markPrerender } = (await import(join(import.meta.dir, "../../hamur/src/shared/prerender.ts"))) as {
  markPrerender: (request: Request) => Request
}

let gate = Promise.resolve("later")

function Late() {
  const value = use(gate)
  setResponseStatus(404)
  useResponseHeader("x-late")[1]("1")
  return createElement("p", null, value)
}

function Page() {
  setResponseStatus(202)
  useResponseHeader("x-early")[1]("1")
  return createElement(
    "main",
    null,
    createElement(Suspense, { fallback: createElement("p", null, "Loading") }, createElement(Late)),
  )
}

const request = () => new Request("http://localhost/posts/x", { headers: { accept: "text/html" } })
const routes = [{ name: "p", path: "/posts/:slug", children: [], component: async () => ({ default: Page }) }]

test("a write after the streamed shell is ignored, answers 202, and dev logs the line", async () => {
  const warned: string[] = []
  const original = console.warn
  console.warn = (...args: unknown[]) => void warned.push(args.join(" "))
  const held = Promise.withResolvers<string>()
  gate = held.promise
  try {
    const handler = createAppHandler({ routes, adapter: { render }, rootId: "r", dev: true })
    const response = await handler.fetch(request())
    held.resolve("later")
    const html = await response.text()
    expect(response.status).toBe(202)
    expect(response.headers.get("x-early")).toBe("1")
    expect(response.headers.has("x-late")).toBe(false)
    expect(html).toContain("later")
    expect(warned).toEqual([
      "[hamur] " +
        diagnostic("HAMUR_W2013", "setResponseStatus(404) after the response started streaming on /posts/x; ignored"),
      "[hamur] " +
        diagnostic(
          "HAMUR_W2013",
          'useResponseHeader("x-late") set after the response started streaming on /posts/x; ignored',
        ),
    ])
  } finally {
    gate = Promise.resolve("later")
    console.warn = original
  }
})

test("without streaming the same page answers 404 with the late header", async () => {
  const handler = createAppHandler({
    routes,
    adapter: { render: (ctx: Parameters<typeof render>[0]) => render({ ...ctx, stream: false }) },
    rootId: "r",
    dev: true,
  })
  const response = await handler.fetch(request())
  expect(response.status).toBe(404)
  expect(response.headers.get("x-late")).toBe("1")
})

function Thrower(): never {
  setResponseStatus(404)
  useResponseHeader("x-dropped")[1]("1")
  throw new Error("kaboom")
}

function Guarded() {
  return createElement(
    "main",
    null,
    createElement(ErrorBoundary, { fallback: () => createElement("p", null, "fallback") }, createElement(Thrower)),
  )
}

test("a status and header written in a render pass that the boundary retry drops do not reach the answer", async () => {
  const guarded = [{ name: "g", path: "/g", children: [], component: async () => ({ default: Guarded }) }]
  const handler = createAppHandler({ routes: guarded, adapter: { render }, rootId: "r" })
  const response = await handler.fetch(new Request("http://localhost/g", { headers: { accept: "text/html" } }))
  const html = await response.text()
  expect(html).toContain("fallback")
  expect([response.status, response.headers.has("x-dropped")]).toEqual([200, false])
})

function Guard() {
  const { status } = useAsyncData("guard", async () => {
    await new Promise((resolve) => setTimeout(resolve, 20))
    throw redirect("/login")
  })
  return createElement("p", null, `status ${status}`)
}

const guardRoutes = (Page: () => unknown) => [
  { name: "x", path: "/x", children: [], component: async () => ({ default: Page }) },
]
const guardRequest = () => new Request("http://localhost/x", { headers: { accept: "text/html" } })

test("a redirect that holds the shell answers 302 with Location, with or without streaming", async () => {
  for (const stream of [true, false]) {
    const handler = createAppHandler({
      routes: guardRoutes(Guard),
      adapter: { render: (ctx: Parameters<typeof render>[0]) => render({ ...ctx, stream }) },
      rootId: "r",
    })
    const response = await handler.fetch(guardRequest())
    expect([response.status, response.headers.get("location"), await response.text()]).toEqual([302, "/login", ""])
  }
})

test("the handler form answers 302 too, and a prerender of the Suspense page reads a redirect", async () => {
  const guard = defineHandler({
    handler: async () => {
      throw redirect("/login")
    },
  })
  const ByHandler = () => {
    useAsyncData(guard, undefined)
    return createElement("p", null, "never")
  }
  const direct = await createAppHandler({ routes: guardRoutes(ByHandler), adapter: { render }, rootId: "r" }).fetch(
    guardRequest(),
  )
  expect([direct.status, direct.headers.get("location")]).toEqual([302, "/login"])
  const Behind = () => createElement(Suspense, { fallback: createElement("p", null, "Loading") }, createElement(Guard))
  const crawled = await createAppHandler({ routes: guardRoutes(Behind), adapter: { render }, rootId: "r" }).fetch(
    markPrerender(guardRequest()),
  )
  expect([crawled.status, crawled.headers.get("location")]).toEqual([302, "/login"])
})

test("behind Suspense in a streamed render the payload carries the redirect and dev logs the line", async () => {
  const warned: string[] = []
  const original = console.warn
  console.warn = (...args: unknown[]) => void warned.push(args.join(" "))
  try {
    const Behind = () =>
      createElement(Suspense, { fallback: createElement("p", null, "Loading") }, createElement(Guard))
    const handler = createAppHandler({ routes: guardRoutes(Behind), adapter: { render }, rootId: "r", dev: true })
    const response = await handler.fetch(guardRequest())
    const html = await response.text()
    expect(response.status).toBe(200)
    expect(response.headers.has("location")).toBe(false)
    expect(html).toContain('"guard":{"redirect":"/login"}')
    expect(warned).toEqual([
      "[hamur] " +
        diagnostic(
          "HAMUR_W2018",
          'redirect("/login") from useAsyncData after the response started streaming on /x; the browser follows it after hydration',
        ),
    ])
  } finally {
    console.warn = original
  }
})
