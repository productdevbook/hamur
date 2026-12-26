import { expect, test } from "bun:test"
import { createAppContext } from "../app/app.ts"
import { createError } from "../app/error.ts"
import { createHead } from "../app/head.ts"
import { createState } from "../app/state.ts"
import {
  clientFallback,
  routeBoundary,
  takeCaughtRenderError,
  takeClientFallbacks,
  takeLateRenderErrors,
} from "./boundary.ts"
import type { ClientContext, RenderContext } from "./types.ts"

const app = () => createAppContext({ state: createState(), config: { public: {} }, head: createHead() })
const entry = { id: "dash-broken", component: null, boundary: { error: () => null } }
const context = (target: ReturnType<typeof app>) =>
  ({
    app: target,
    url: new URL("http://localhost/dash/broken"),
    baseURL: "/",
    route: { name: "dash-broken" },
    payload: {},
  }) as unknown as RenderContext & ClientContext

test("on the client a caught render error runs page:error and app:error once, however often the boundary renders", async () => {
  const target = app()
  const seen: string[] = []
  target.hooks.hook("page:error", () => void seen.push("page:error"))
  target.hooks.hook("app:error", (_error, { source }) => void seen.push(`app:error ${source}`))
  const error = createError({ status: 500, message: "boom" })
  routeBoundary(context(target), entry, error)
  routeBoundary(context(target), entry, error)
  await Promise.resolve()
  await Promise.resolve()
  expect(seen.sort()).toEqual(["app:error render", "page:error"])
})

test("on the server the caught error is handed to the handler once", () => {
  const target = app()
  target.event = { response: { status: 200, headers: new Headers() } } as never
  const error = new Error("boom")
  routeBoundary(context(target), entry, error)
  expect(takeCaughtRenderError(target)).toEqual({ error })
  expect(takeCaughtRenderError(target)).toBeUndefined()
})

test("a catch after the shell was taken is a late one: it is listed once and changes neither the status nor the payload", () => {
  const target = app()
  target.event = { response: { status: 200, headers: new Headers() } } as never
  const ctx = context(target)
  expect(takeCaughtRenderError(target)).toBeUndefined()
  const error = new Error("late")
  routeBoundary(ctx, entry, error)
  routeBoundary(ctx, entry, error)
  expect(takeLateRenderErrors(target)).toEqual([error])
  expect(takeLateRenderErrors(target)).toEqual([])
  expect((target.event as unknown as { response: { status: number } }).response.status).toBe(200)
  expect(ctx.payload.boundary).toBeUndefined()
})

test("a 404 renders the not-found component with the <route>:not-found id, any other status the route boundary, and a 500 under a not-found component alone is not caught", () => {
  const target = app()
  target.event = { response: { status: 200, headers: new Headers() } } as never
  const covered = { id: "shop-id", component: null, boundary: { error: "ShopError", notFound: "ShopNotFound" } }
  const ctx = context(target)
  const missing = routeBoundary(ctx, covered, createError({ status: 404 }))
  expect(missing).toMatchObject({
    component: "ShopNotFound",
    id: "shop-id:not-found",
    caught: "not-found",
    error: { status: 404, route: "dash-broken" },
  })
  expect(ctx.payload.boundary).toMatchObject({ id: "shop-id:not-found", error: { status: 404 }, render: true })
  expect(routeBoundary(context(app()), covered, createError({ status: 403 }))).toMatchObject({
    component: "ShopError",
    id: "shop-id:error",
    caught: "error",
  })
  expect(
    routeBoundary(context(app()), { ...covered, boundary: { notFound: "ShopNotFound" } }, createError({ status: 500 })),
  ).toBeUndefined()
})

test("a ClientFallback is listed by id once, its error reaches onSsrError and the handler, and the ids are taken once", () => {
  const target = app()
  const seen: unknown[] = []
  const first = new Error("first")
  const second = new Error("second")
  clientFallback(target, "a", first, (error) => void seen.push(error))
  clientFallback(target, "a", second, (error) => void seen.push(error))
  clientFallback(target, "b", first)
  expect(takeClientFallbacks(target)).toEqual({ ids: ["a", "b"], errors: [second, first] })
  expect(seen).toEqual([second])
  expect(takeClientFallbacks(target)).toEqual({ ids: [], errors: [] })
})

test("an onSsrError that throws or rejects is reported as an error of its own, never left unhandled", async () => {
  const target = app()
  const thrown = new Error("sync")
  const rejected = new Error("async")
  clientFallback(target, "a", new Error("render"), () => {
    throw thrown
  })
  clientFallback(target, "b", new Error("render"), () => Promise.reject(rejected))
  expect(takeClientFallbacks(target).errors).toContain(thrown)
  await Promise.resolve()
  await Promise.resolve()
  expect(takeLateRenderErrors(target)).toContain(rejected)
})

test("each request reports a shared render error once", () => {
  const error = new Error("shared")
  for (const target of [app(), app()]) {
    target.event = { response: { status: 200, headers: new Headers() } } as never
    routeBoundary(context(target), entry, error)
    expect(takeCaughtRenderError(target)?.error).toBe(error)
    routeBoundary(context(target), entry, error)
    expect(takeLateRenderErrors(target)).toEqual([])
  }
})
