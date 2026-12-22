import { afterEach, expect, spyOn, test } from "bun:test"
import { createActionRunner } from "../app/action-runner.ts"
import type { AppContext } from "../app/app.ts"
import { createError, forbidden, isHamurError, notFound, type HamurError } from "../app/error.ts"
import { serverFunctionStub } from "../app/server-function-call.ts"
import { type Handler } from "../app/server-function.ts"
import { createEvent } from "../server/event.ts"
import type { StandardSchemaV1 } from "../server/standard-schema.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { defineHandler, nameServerFunction } from "./function.ts"
import { createAppHandler } from "./handler.ts"

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
const same = <T extends true>(): T | void => {}

const schema = <T>(): StandardSchemaV1<unknown, T> => ({
  "~standard": { version: 1, vendor: "test", validate: (value) => ({ value: value as T }) },
})

const ID = "0123456789abcdef"
const restores: Array<() => void> = []
afterEach(() => restores.splice(0).forEach((restore) => restore()))

const createPost = defineHandler({
  input: schema<{ title: string }>(),
  errors: { 409: schema<{ conflictId: number; at: Date }>(), 422: schema<{ field: "title" }>() },
  handler: ({ title }) => {
    if (title === "taken")
      throw createError({ status: 409, message: "Taken", data: { conflictId: 7, at: new Date(5) } })
    if (title === "") throw createError({ status: 422, data: { field: "title" as const } })
    if (title === "teapot") throw createError({ status: 418 })
    return { title }
  },
})

function throughHandler(fns: Record<string, Handler<never, unknown>>) {
  const serverFunctions = new Map(
    Object.entries(fns).map(([id, fn]) => [
      id,
      { name: id, label: `posts.ts#${id}`, method: fn.method, load: async () => fn },
    ]),
  )
  const handler = createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    serverFunctions,
    server: { logLevel: "silent" },
  })
  const fetchSpy = spyOn(globalThis, "fetch").mockImplementation(((input: string, init?: RequestInit) =>
    handler.fetch(new Request(new URL(input, "http://localhost"), init))) as typeof fetch)
  restores.push(() => fetchSpy.mockRestore())
}

const stub = () => serverFunctionStub(ID, { method: "POST", url: `/_hamur/fn/${ID}` }) as unknown as typeof createPost

test("isHamurError(error, status, handler) narrows data to what errors declares for that status, serialized as the call gives it", () => {
  const check = (error: unknown) => {
    if (isHamurError(error, 409, createPost)) {
      same<Equal<typeof error.status, 409>>()
      same<Equal<typeof error.data, { conflictId: number; at: Date } | undefined>>()
    }
    if (isHamurError(error, 418, createPost)) same<Equal<typeof error.data, unknown>>()
    if (isHamurError(error, 409 as number, createPost)) same<Equal<typeof error.data, unknown>>()
    if (isHamurError(error, 409, defineHandler({ handler: () => 1 }))) same<Equal<typeof error.data, unknown>>()
    if (isHamurError(error, 409)) {
      same<Equal<typeof error.status, 409>>()
      same<Equal<typeof error.data, unknown>>()
    }
    if (isHamurError(error)) same<Equal<typeof error, HamurError>>()
    const status = (Math.random() > 0.5 ? 409 : 422) as 409 | 422
    if (isHamurError(error, status, createPost)) {
      if (error.status === 422) same<Equal<typeof error.data, { field: "title" } | undefined>>()
      else same<Equal<typeof error.data, { conflictId: number; at: Date } | undefined>>()
    }
    // @ts-expect-error a status is a number
    isHamurError(error, "409", createPost)
    // @ts-expect-error the third argument is a handler
    isHamurError(error, 409, { 409: 1 })
  }
  check(undefined)
  same<
    Equal<
      typeof createPost,
      Handler<
        { title: string },
        { title: string },
        unknown,
        { title: string },
        {
          409: StandardSchemaV1<unknown, { conflictId: number; at: Date }>
          422: StandardSchemaV1<unknown, { field: "title" }>
        }
      >
    >
  >()
})

test("isHamurError(error, status) is true only for a HamurError of that status", () => {
  const error = createError({ status: 409, data: { conflictId: 1 } })
  expect([
    isHamurError(error, 409),
    isHamurError(error, 422),
    isHamurError(error, 409, createPost),
    isHamurError(error, 422, createPost),
    isHamurError(error),
  ]).toEqual([true, false, true, false, true])
  expect(isHamurError({ status: 409, message: "x" }, 409, createPost)).toBe(false)
  expect(isHamurError(Object.assign(new Error("x"), { status: 409 }), 409)).toBe(false)
  const list = [new Error("x"), error, createError({ status: 500 })]
  expect([list.find(isHamurError), list.filter(isHamurError).length, list.some(isHamurError)]).toEqual([error, 2, true])
})

test("a stub call rejects with the declared status and data, and the guard narrows it", async () => {
  throughHandler({ [ID]: createPost })
  const error = await stub()({ title: "taken" }).catch((reason: unknown) => reason)
  expect(isHamurError(error, 422, createPost)).toBe(false)
  if (!isHamurError(error, 409, createPost)) throw new Error("expected the declared 409")
  expect(error.data?.conflictId).toBe(7)
  expect(error.data?.at).toEqual(new Date(5))
  const teapot = await stub()({ title: "teapot" }).catch((reason: unknown) => reason)
  expect([isHamurError(teapot, 418, createPost), isHamurError(teapot, 418, createPost) && teapot.data]).toEqual([
    true,
    undefined,
  ])
})

test("a handler's notFound() and forbidden() reach the stub call as the HamurError of that status and message", async () => {
  const find = defineHandler({
    input: schema<{ title: string }>(),
    handler: ({ title }) => (title === "secret" ? forbidden() : notFound(`No post ${title}`)),
  })
  throughHandler({ [ID]: find as never })
  const missing = await stub()({ title: "7" }).catch((reason: unknown) => reason)
  expect([isHamurError(missing, 404), (missing as HamurError).message]).toEqual([true, "No post 7"])
  const denied = await stub()({ title: "secret" }).catch((reason: unknown) => reason)
  expect([isHamurError(denied, 403), (denied as HamurError).message]).toEqual([true, "Forbidden"])
})

test("on the server the call throws the handler's own error, which the guard narrows the same way", async () => {
  nameServerFunction(createPost, { id: ID, label: "posts.ts#createPost", url: `/_hamur/fn/${ID}` })
  const event = createEvent(new Request("http://localhost/x", { method: "POST" }))
  const error = await createPost({ title: "" }, { event }).catch((reason: unknown) => reason)
  expect(isHamurError(error, 409, createPost)).toBe(false)
  expect(isHamurError(error, 422, createPost) && error.data?.field).toBe("title")
})

test("a call in process during SSR fails as the same call over the wire: declared, foreign, hook-chosen, masked and fatal errors", async () => {
  const fns: Record<string, Handler<never, unknown>> = {
    declared: createPost as never,
    foreign: defineHandler({
      handler: () => {
        throw Object.assign(new Error("conflict"), { status: 409 })
      },
    }),
    hooked: defineHandler({
      handler: () => {
        throw new Error("unique violation")
      },
    }),
    leak: defineHandler({
      handler: () => {
        throw Object.assign(new Error("db password"), { fatal: true })
      },
    }),
    fatal: defineHandler({
      handler: () => {
        throw createError({ status: 500, message: "Down", fatal: true })
      },
    }),
  }
  const inputs: Record<string, unknown> = {
    declared: { title: "taken" },
    foreign: null,
    hooked: null,
    leak: null,
    fatal: null,
  }
  for (const [id, fn] of Object.entries(fns))
    nameServerFunction(fn, { id, label: `posts.ts#${id}`, url: `/_hamur/fn/${id}` })
  const shape = (error: unknown) =>
    isHamurError(error)
      ? { hamur: true, status: error.status, message: error.message, data: error.data, fatal: error.fatal }
      : { hamur: false, error }
  const ssr: Record<string, unknown> = {}
  const serverFunctions = new Map(
    Object.entries(fns).map(([id, fn]) => [
      id,
      { name: id, label: `posts.ts#${id}`, method: fn.method, load: async () => fn },
    ]),
  )
  const adapter = {
    render: async (ctx: { app: AppContext }) => {
      const { event } = ctx.app
      for (const [id, fn] of Object.entries(fns))
        ssr[id] = shape(
          await (fn as unknown as (input: unknown, init: unknown) => Promise<unknown>)(inputs[id], { event }).catch(
            (error: unknown) => error,
          ),
        )
      return { body: "" }
    },
  }
  const page = { name: "index", path: "/", children: [], component: async () => ({ default: "index" }) }
  const handler = createAppHandler({
    routes: [page],
    adapter,
    rootId: "r",
    serverFunctions,
    server: { logLevel: "silent" },
  } as never)
  const hooked: string[] = []
  handler.hooks.hook("function:error", (raw, { name }) => {
    hooked.push(name)
    if (name === "hooked") return createError({ status: 409, message: "Taken", data: { conflictId: 2 }, fatal: true })
  })
  await handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
  const fetchSpy = spyOn(globalThis, "fetch").mockImplementation(((input: string, init?: RequestInit) =>
    handler.fetch(new Request(new URL(input, "http://localhost"), init))) as typeof fetch)
  restores.push(() => fetchSpy.mockRestore())
  const wire: Record<string, unknown> = {}
  for (const id of Object.keys(fns))
    wire[id] = shape(
      await serverFunctionStub(id, { method: "POST", url: `/_hamur/fn/${id}` })(inputs[id]).catch(
        (error: unknown) => error,
      ),
    )
  expect(ssr).toEqual(wire)
  expect(ssr).toEqual({
    declared: { hamur: true, status: 409, message: "Taken", data: { conflictId: 7, at: new Date(5) }, fatal: false },
    foreign: { hamur: true, status: 500, message: "Internal Server Error", data: undefined, fatal: false },
    hooked: { hamur: true, status: 409, message: "Taken", data: { conflictId: 2 }, fatal: true },
    leak: { hamur: true, status: 500, message: "Internal Server Error", data: undefined, fatal: false },
    fatal: { hamur: true, status: 500, message: "Down", data: undefined, fatal: true },
  })
  expect(hooked.sort()).toEqual(
    Object.keys(fns)
      .flatMap((name) => [name, name])
      .sort(),
  )
})

test("useAction's error is the stub's, so the guard narrows it", async () => {
  throughHandler({ [ID]: createPost })
  const runner = createActionRunner(stub(), { options: () => ({}), refresh: () => Promise.resolve() })
  await runner.run({ title: "taken" }).catch(() => {})
  const { error } = runner.get()
  expect(isHamurError(error, 409, createPost) && error.data?.conflictId).toBe(7)
})

test("errors maps a status from 400 to 599 to a Standard Schema, else the definition throws", () => {
  const define = (errors: unknown) => () => defineHandler({ errors, handler: () => 1 } as never)
  expect(define({ 404: schema<{ id: string }>(), 599: schema<null>() })).not.toThrow()
  expect(define([schema()])).toThrow(
    new DiagnosticError("HAMUR_E2096", "errors must be an object of statuses to Standard Schemas"),
  )
  expect(define({ 200: schema() })).toThrow(
    new DiagnosticError("HAMUR_E2096", 'errors key "200" must be a status from 400 to 599'),
  )
  expect(define({ "4e2": schema() })).toThrow(
    new DiagnosticError("HAMUR_E2096", 'errors key "4e2" must be a status from 400 to 599'),
  )
  expect(define({ "0409": schema() })).toThrow(
    new DiagnosticError("HAMUR_E2096", 'errors key "0409" must be a status from 400 to 599'),
  )
  expect(define({ 404: { id: "string" } })).toThrow(
    new DiagnosticError("HAMUR_E2090", "errors[404] must be a Standard Schema"),
  )
})
