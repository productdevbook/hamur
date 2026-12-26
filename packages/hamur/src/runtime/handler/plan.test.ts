import { runInNewContext } from "node:vm"
import { spanResult, type TraceState, type ReadonlySpan } from "../../server/telemetry/trace.ts"
import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import { useEvent, type RequestStore } from "../../server/context.ts"
import { $fetch } from "../../server/fetch.ts"
import { rawRoutes } from "../../../../../tests/utils/route.ts"
import { rewrite } from "../../app/redirect.ts"
import { setParamMatchers } from "../../app/params.ts"
import type { LazyRoute } from "../../app/routes.ts"
import { defineMiddleware } from "../../app/server-function.ts"
import {
  defaultPipeline,
  middleware,
  notFound,
  pages,
  pipeline,
  serverRoutes,
  staticFiles,
  type Stage,
} from "../../pipeline/index.ts"
import { STAGE_NAMES, type PipelineFetch } from "../../pipeline/stages.ts"
import { after, onDispose } from "../../server/after.ts"
import {
  ANSWER_ORDER,
  ANSWER_PLACES,
  ask,
  noAnswerSteps,
  SEGMENTS,
  type AnswerStepName,
} from "../../server/answer-mask.ts"
import { assertBodySize, readBody } from "../../server/body.ts"
import { configureAppKey } from "../../server/crypto/app-key.ts"
import { createEvent, eventInternals, type HamurEvent } from "../../server/event.ts"
import { eventHandler } from "../../server/handler.ts"
import { setCookie } from "../../server/cookie.ts"
import { setHeader } from "../../server/utils.ts"
import { getRequestId } from "../../server/telemetry/request-id.ts"
import { defineHandler, nameServerFunction, type HandlerContext } from "../function.ts"
import { fromNodeHandler } from "../../server/node-handler.ts"
import type { HamurServer } from "../../server/plugin.ts"
import { getRouteRules } from "../../server/route-rules.ts"
import { setReroute } from "../../shared/reroute.ts"
import type { ServerDefinition } from "../server-root.ts"
import { createAppHandler } from "../handler.ts"
import { shellStep } from "./shell.ts"
import { submitForm } from "./form.ts"
import { createPages } from "./pages.ts"
import { componentHandlers } from "./server-component.ts"
import { composeEndpoint, createRoute } from "./server-function.ts"
import { buildContexts } from "./contexts.ts"
import { derivedOptions, handlerOptions, type AppHandlerOptions } from "./options.ts"
import { noteFile, noteKeptByCdnAlone, noteNegotiated, noteProxied, noteShell } from "./notes.ts"
import { ANSWER_STEPS, answerHalves } from "./answer-steps.ts"
import {
  compose,
  composeAnswer,
  NEXT_STAGE,
  run,
  type Answer,
  type AnswerStep,
  type AroundStep,
  type BeforeStep,
  type MaybePromise,
} from "./compose.ts"
import { composeEverything, MODES, type Mode } from "./facts.ts"
import { planOf, STEP_ROWS } from "./plan.ts"

interface Trail {
  seen: string[]
}

const trail = (): Trail => ({ seen: [] })

const before = (name: string, answer: () => MaybePromise<Answer | typeof NEXT_STAGE>): BeforeStep<Trail> => ({
  name,
  kind: "before",
  run: (ctx) => {
    ctx.seen.push(name)
    return answer()
  },
})

const named = (name: string) => () => new Response(name)

const textOf = async (answer: MaybePromise<Answer>) => (await answer)!.text()

const runs = <T>(list: readonly T[], key: (item: T) => string) =>
  list.map(key).filter((value, index, all) => value !== all[index - 1])

const groupSteps = (group: string) => STEP_ROWS.filter((row) => row.group === group).map((row) => row.name)

test("the request half has its groups in one fixed order, each in one place, the stages as the default pipeline orders them", () => {
  expect(runs(STEP_ROWS, (row) => row.group)).toEqual([
    "rules",
    "open",
    "tenant",
    "draft",
    "entry",
    "request hook",
    "access",
    "early",
    "pipeline",
    ...STAGE_NAMES,
  ])
})

test("the answer half runs settle, dress, hook and finish, each segment in one place", () => {
  expect(runs(ANSWER_STEPS, (step) => step.segment)).toEqual(["settle", "dress", "hook", "finish"])
})

test("the revalidation endpoint is tried before the origin check it is exempt from", () => {
  for (const group of ["routeRules", "serverRoutes"]) {
    const names = groupSteps(group)
    expect(names.indexOf("revalidation endpoint")).toBeGreaterThanOrEqual(0)
    expect(names.indexOf("revalidation endpoint")).toBeLessThan(
      names.findIndex((name) => name.endsWith("origin check")),
    )
  }
})

test("a before step's Response ends the list, and the steps after it do not run", async () => {
  const ctx = trail()
  const plan = compose([before("a", () => undefined), before("b", named("b")), before("c", named("c"))])
  expect(await textOf(plan(ctx, named("tail")))).toBe("b")
  expect(ctx.seen).toEqual(["a", "b"])
})

test("the tail answers when every step lets the request go on", async () => {
  const ctx = trail()
  const plan = compose([before("a", () => undefined), before("b", async () => undefined)])
  expect(await textOf(plan(ctx, named("tail")))).toBe("tail")
  expect(ctx.seen).toEqual(["a", "b"])
})

test("the next stage mark skips the rest of the list and runs the tail", async () => {
  const ctx = trail()
  const plan = compose([before("a", async (): Promise<typeof NEXT_STAGE> => NEXT_STAGE), before("b", named("b"))])
  expect(await textOf(plan(ctx, named("tail")))).toBe("tail")
  expect(ctx.seen).toEqual(["a"])
})

test("a list of synchronous steps answers with a Response, not a promise", () => {
  const plan = compose([before("a", () => undefined), before("b", named("b"))])
  expect(plan(trail(), named("tail"))).toBeInstanceOf(Response)
})

test("an asynchronous step is awaited before the next one runs", async () => {
  const ctx = trail()
  const plan = compose([
    before("a", () => new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), 5))),
    before("b", named("b")),
  ])
  const answer = plan(ctx, named("tail"))
  expect(answer).toBeInstanceOf(Promise)
  expect(ctx.seen).toEqual(["a"])
  expect(await textOf(answer)).toBe("b")
  expect(ctx.seen).toEqual(["a", "b"])
})

test("an around step wraps the steps after it and the tail, and calls next once", async () => {
  const ctx = trail()
  let calls = 0
  const wrap: AroundStep<Trail> = {
    name: "wrap",
    kind: "around",
    run: async (ctx, next) => {
      ctx.seen.push("wrap in")
      calls++
      const inner = await textOf(next())
      ctx.seen.push("wrap out")
      return new Response(`wrapped ${inner}`)
    },
  }
  const plan = compose([before("a", () => undefined), wrap, before("b", () => undefined)])
  expect(await textOf(plan(ctx, named("tail")))).toBe("wrapped tail")
  expect(ctx.seen).toEqual(["a", "wrap in", "b", "wrap out"])
  expect(calls).toBe(1)
})

test("a synchronous throw reaches the one catch, and its answer is the plan's", () => {
  const caught: unknown[] = []
  const plan = compose([
    before("a", () => {
      throw new Error("sync")
    }),
  ])
  const answer = run(plan, trail(), (_ctx, error) => {
    caught.push(error)
    return new Response("caught")
  })
  expect(answer).toBeInstanceOf(Response)
  expect((caught[0] as Error).message).toBe("sync")
})

test("a rejection reaches the one catch, also from inside an around step", async () => {
  const caught: string[] = []
  const catchAll = (_ctx: Trail, error: unknown) => {
    caught.push((error as Error).message)
    return new Response("caught")
  }
  const wrap: AroundStep<Trail> = { name: "wrap", kind: "around", run: (_ctx, next) => next() }
  const rejected = compose([
    before("a", async () => {
      throw new Error("async")
    }),
  ])
  const thrownInside = compose([
    wrap,
    before("b", async () => undefined),
    before("c", () => {
      throw new Error("inside")
    }),
  ])
  expect(await textOf(run(rejected, trail(), catchAll))).toBe("caught")
  expect(await textOf(run(thrownInside, trail(), catchAll))).toBe("caught")
  expect(caught).toEqual(["async", "inside"])
})

test("the catch is not called when the plan answers", async () => {
  let called = false
  const plan = compose([before("a", async () => new Response("a"))])
  const answer = run(plan, trail(), () => {
    called = true
    return undefined
  })
  expect(await textOf(answer)).toBe("a")
  expect(called).toBe(false)
})

test("answer steps run in order, each on the response of the one before", async () => {
  const header = (name: string, sync: boolean): AnswerStep<Trail> => ({
    name,
    segment: "dress",
    run: (ctx, response) => {
      ctx.seen.push(name)
      const headers = new Headers(response.headers)
      headers.append("x-steps", name)
      const next = new Response(response.body, { status: response.status, headers })
      return sync ? next : Promise.resolve(next)
    },
  })
  const ctx = trail()
  const answer = composeAnswer([header("a", true), header("b", false), header("c", true)])
  const response = await answer(ctx, new Response("body"))
  expect(response.headers.get("x-steps")).toBe("a, b, c")
  expect(ctx.seen).toEqual(["a", "b", "c"])
  expect(await response.text()).toBe("body")
})

test("synchronous answer steps give a Response, not a promise", () => {
  const same: AnswerStep<Trail> = { name: "same", segment: "finish", run: (_ctx, response) => response }
  const given = new Response("body")
  expect(composeAnswer([same, same])(trail(), given)).toBe(given)
})

test("a stage that ends itself goes to its end, and one that lets the request go on reaches it too", async () => {
  const ctx = trail()
  const last = compose([before("last", named("last"))])
  const ended = compose([before("a", () => NEXT_STAGE), before("b", named("b"))], last)
  const through = compose([before("c", () => undefined)], last)
  expect(await textOf(ended(ctx, named("tail")))).toBe("last")
  expect(await textOf(through(ctx, named("tail")))).toBe("last")
  expect(ctx.seen).toEqual(["a", "last", "c", "last"])
})

const NAMES: readonly AnswerStepName[] = SEGMENTS.flatMap((segment) => ANSWER_ORDER[segment])

test("each answer step has its row, in the order its bit says", () => {
  expect(ANSWER_STEPS.map(({ name }): string => name)).toEqual([...NAMES])
})

test("a step that asks for another runs it when it is of a later segment, and only then", async () => {
  for (const asker of NAMES)
    for (const wanted of NAMES) {
      const event = createEvent(new Request("http://localhost/"))
      const masks = noAnswerSteps()
      eventInternals(event).masks = masks
      ask(event, asker)
      const ran: string[] = []
      const halves = answerHalves<undefined>(
        NAMES.map((name) => ({
          name,
          ...ANSWER_PLACES[name],
          needed: () => false,
          run: (_ctx, response) => {
            ran.push(name)
            if (name === asker) ask(event, wanted)
            return response
          },
        })),
      )
      let answer = new Response(null)
      for (const segment of SEGMENTS) answer = await halves.composed(segment, masks[segment])(undefined, answer)
      const later = SEGMENTS.indexOf(ANSWER_PLACES[wanted].segment) > SEGMENTS.indexOf(ANSWER_PLACES[asker].segment)
      expect([asker, wanted, ...ran]).toEqual([asker, wanted, asker, ...(later ? [wanted] : [])])
    }
})

test("an answer half is composed once for a mask", () => {
  const halves = answerHalves(ANSWER_STEPS)
  expect(halves.composed("dress", 3)).toBe(halves.composed("dress", 3))
  expect(halves.composed("dress", 1)).not.toBe(halves.composed("dress", 3))
  expect(halves.kept.dress.size).toBe(2)
})

test("a note asks for the step that reads it", () => {
  const writers: Array<[(event: HamurEvent) => void, AnswerStepName]> = [
    [noteNegotiated, "negotiated vary"],
    [noteKeptByCdnAlone, "cdn cache control"],
    [noteFile, "file csp"],
    [noteShell, "shell"],
    [noteProxied, "network mark"],
  ]
  for (const [write, step] of writers) {
    const event = createEvent(new Request("http://localhost/"))
    const masks = (eventInternals(event).masks = noAnswerSteps())
    write(event)
    expect(NAMES.filter((name) => masks[ANSWER_PLACES[name].segment] & ANSWER_PLACES[name].bit)).toEqual([step])
  }
})

const page = (name: string, path: string): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: name }),
})

const OPTIONS = (): AppHandlerOptions => ({
  routes: [page("about", "/about"), page("docs", "/docs/**:path")],
  adapter: { render: async (ctx) => ({ body: `<p>${ctx.route.name}</p>` }) },
  rootId: "app",
  buildId: "build",
  serverRoutes: rawRoutes([
    {
      name: "item",
      path: "/api/item",
      method: "GET",
      handler: async () => ({ default: eventHandler(() => ({ item: 1 })) }),
    },
  ]),
  writeLine: () => {},
})

const withPlugin = (plugin: (server: HamurServer) => unknown): Partial<AppHandlerOptions> => ({
  serverRoot: [{ door: "server/index.ts", server: { plugins: [async (server) => void (await plugin(server))] } }],
})

const get = (path: string, init?: RequestInit) => new Request(`http://localhost${path}`, init)

/** A served app, with the plan of a path as its requests get it. */
async function served(options: Partial<AppHandlerOptions> = {}) {
  const app = { ...OPTIONS(), ...options }
  const contexts = buildContexts(derivedOptions(handlerOptions(app)), {
    createPages,
    adapter: app.adapter,
    shellStep,
    submitForm,
    composeEndpoint,
    createRoute,
    componentHandlers,
  })
  await (await contexts.fetch(get("/api/item"))).text()
  const planAt = (path: string, method = "GET", mode: Mode = MODES.request.first) => {
    const facts = contexts.serving.facts!
    return planOf(facts, facts.matchContext.find(path, method), method, mode)
  }
  const answerNames = new Set<string>(ANSWER_STEPS.map(({ name }) => name))
  return {
    ...contexts,
    planAt,
    requestSteps: (...asked: Parameters<typeof planAt>) =>
      planAt(...asked).steps.filter((name) => !answerNames.has(name)),
  }
}

describe("a plan", () => {
  const saved = process.env.HAMUR_KEY
  const clear = () => configureAppKey(undefined, { dev: false, warn: () => {} })
  beforeEach(() => {
    delete process.env.HAMUR_KEY
    clear()
  })
  afterEach(() => {
    if (saved !== undefined) process.env.HAMUR_KEY = saved
    clear()
  })

  test("of a plain GET handler in the default config has the handler and the steps that read a foreign answer's own headers", async () => {
    const { planAt } = await served()
    expect(planAt("/api/item").steps).toEqual(["handler route", "security headers", "nonce", "etag", "after work"])
  })

  test("asks for no answer step before a plain GET handler in the default config runs, but for a foreign answer", async () => {
    const { planAt } = await served()
    const { asked, foreign } = planAt("/api/item")
    expect(asked).toEqual({ settle: 0, dress: 0, hook: 0, finish: 0 })
    expect([foreign.settle, foreign.dress > 0, foreign.hook, foreign.finish > 0]).toEqual([0, true, 0, true])
  })

  test("rewrites combine answer steps without writing to shared route plans", async () => {
    const { fetch, planAt } = await served({
      routeRules: {
        "/from": { rewrite: "/middle", headers: { "x-from": "1" } },
        "/middle": { rewrite: "/api/item" },
      },
    })
    for (const path of ["/from", "/middle", "/api/item"]) {
      const plan = planAt(path, "GET", path === "/from" ? MODES.request.first : MODES.request.target)
      Object.freeze(plan.asked)
      Object.freeze(plan.foreign)
    }
    for (const path of ["/from", "/api/item", "/from"]) {
      const response = await fetch(get(path))
      expect(response.headers.get("x-from")).toBe(path === "/from" ? "1" : null)
      expect(response.headers.get("x-content-type-options")).toBe("nosniff")
      expect(await response.json()).toEqual({ item: 1 })
    }
  })

  test("has the stages its entry can reach", async () => {
    const { requestSteps } = await served()
    expect(requestSteps("/api/item", "POST")).toEqual(["origin check", "method not allowed"])
    expect(requestSteps("/about")).toEqual(["page match", "page"])
    expect(requestSteps("/docs/a")).toEqual(["page match", "page", "fall through", "not found"])
    expect(requestSteps("/nope")).toEqual([
      "server component",
      "endpoints",
      "server function",
      "fall through",
      "not found",
    ])
  })

  test("has the steps of what the app configures, for the modes they exist in", async () => {
    const { requestSteps } = await served({
      routeRules: { "/api/**": { cors: true, rateLimit: { limit: 100, window: 60 } } },
      openapi: { path: "/docs/openapi.json", serve: async () => new Response("{}") },
    })
    expect(requestSteps("/api/item")).toEqual(["cors", "rate limit", "handler route"])
    expect(requestSteps("/api/item", "GET", MODES.request.target)).toEqual(["body limit", "handler route"])
    expect(requestSteps("/api/item", "GET", MODES.prerender.first)).toEqual([
      "prerender entries",
      "prerender not found",
      "prerender error page",
      "prerender redirect page",
      "cors",
      "handler route",
    ])
    expect(requestSteps("/api/item", "GET", MODES.renderPage.first)).toEqual(["fall through", "not found"])
    expect(requestSteps("/docs/a")).toContain("endpoints")
    expect(requestSteps("/about")).not.toContain("endpoints")
  })

  test("has the stages of the app's pipeline in its order, with every step of each", async () => {
    const { requestSteps } = await served(root({ fetch: pipeline(pages(), serverRoutes()) }))
    expect(requestSteps("/api/item")).toEqual(["pages", "serverRoutes", "notFound"].flatMap(groupSteps))
  })

  test("keeps every step of a stage where the app's own code runs the stages", async () => {
    const own: Stage = (_request, _ctx, next) => next()
    for (const fetch of [
      pipeline(own, serverRoutes(), pages(), notFound()),
      ((request, ctx) => defaultPipeline(request, ctx)) satisfies PipelineFetch,
    ]) {
      const { requestSteps } = await served(root({ fetch }))
      expect(requestSteps("/api/item")).toEqual(["pipeline", ...STAGE_NAMES.flatMap(groupSteps)])
    }
  })

  test("is one for an entry, a method and a mode, and one for every method the entry does not name", async () => {
    const { planAt } = await served()
    expect(planAt("/docs/b")).toBe(planAt("/docs/a"))
    expect(planAt("/docs/a", "HEAD")).not.toBe(planAt("/docs/a"))
    expect(planAt("/docs/a", "GET", MODES.request.target)).not.toBe(planAt("/docs/a"))
    expect(planAt("/docs/a", "PURGE")).toBe(planAt("/docs/a", "ANYTHING"))
  })

  test("matches the route rules at the request only where a request can tell them apart", async () => {
    const { requestSteps } = await served({
      routeRules: {
        "/api/**": { rateLimit: { limit: 100, window: 60 } },
        "/docs/secret": { basicAuth: { username: "a", password: "b" } },
        "PUT /about": { cors: true },
      },
    })
    expect(requestSteps("/api/item")).toEqual(["rate limit", "handler route"])
    expect(requestSteps("/about")).toEqual(["page match", "page"])
    expect(requestSteps("/about", "PUT")).toContain("cors")
    expect(requestSteps("/about", "PURGE")).not.toContain("cors")
    expect(requestSteps("/about", "OPTIONS").slice(0, 2)).toEqual(["rules", "cors"])
    expect(requestSteps("/api/item", "OPTIONS")[0]).toBe("rules")
    expect(requestSteps("/docs/a").slice(0, 2)).toEqual(["rules", "access rules"])
    expect(requestSteps("/nope").slice(0, 3)).toEqual(["rules", "access rules", "rate limit"])
  })

  test("has every access rule where a file may answer, whose rule is another path's", async () => {
    const { requestSteps } = await served({
      routeRules: { "/about.html": { basicAuth: { username: "a", password: "b" } } },
      files: { read: async () => undefined },
    })
    expect(requestSteps("/about")).toEqual(["access rules", "public file", "page match", "page"])
  })

  test("has the file step and the access rules of other paths only where the build's table has a file, and looks nothing up elsewhere", async () => {
    const read: string[] = []
    const { requestSteps, fetch } = await served({
      routeRules: { "/about.html": { basicAuth: { username: "a", password: "b" } } },
      files: { table: { "about.html": {} }, read: async (path) => void read.push(path) },
    })
    expect(requestSteps("/about")).toEqual(["access rules", "public file", "page match", "page"])
    expect(requestSteps("/%61bout").slice(0, 2)).toEqual(["access rules", "public file"])
    expect(requestSteps("/api/item")).toEqual(["handler route"])
    expect(requestSteps("/docs/a")).toEqual(["page match", "page", "fall through", "not found"])
    await (await fetch(get("/docs/a"))).text()
    expect(read).toEqual([])
    await (await fetch(get("/about", { headers: { authorization: `Basic ${btoa("a:b")}` } }))).text()
    expect(read).not.toEqual([])
  })

  test("looks no file up where none is listed, also under a param matcher and the app's own fetch", async () => {
    const read: string[] = []
    const files = { table: { "hello.txt": {} }, read: async (path: string) => void read.push(path) }
    setParamMatchers({ known: { file: "app/params/known.ts", match: () => true } })
    try {
      const matched = await served({ files, routes: [{ ...page("item", "/items/:id"), matchers: { id: "known" } }] })
      expect(matched.requestSteps("/items/1")).not.toContain("public file")
      expect(matched.requestSteps("/hello.txt")).toContain("public file")
    } finally {
      setParamMatchers({})
    }
    const { fetch } = await served({
      files,
      ...root({ fetch: pipeline(staticFiles(), serverRoutes(), notFound()) }),
    })
    expect(await (await fetch(get("/api/item"))).json()).toEqual({ item: 1 })
    expect(read).toEqual([])
  })

  test("keeps the file step for every path with an ASSETS binding", async () => {
    const { requestSteps } = await served({ assetsBinding: true })
    expect(requestSteps("/api/item")).toEqual(["public file", "handler route"])
  })

  test("has the steps of the request list that may run for its paths", async () => {
    const pass = defineMiddleware(({ next }) => next())
    const { planAt, requestSteps } = await served(
      root({
        middleware: [
          { route: "/api/**", handler: pass },
          { route: "/docs/a", handler: pass },
        ],
      }),
    )
    expect(requestSteps("/about")).not.toContain("request list")
    const { list } = planAt("/api/item").route
    expect([list.steps.map(({ route }) => route), list.always.size]).toEqual([["/api/**"], 1])
    expect(planAt("/docs/b").route.list.steps.map(({ route }) => route)).toEqual(["/docs/a"])
    expect(planAt("/docs/b").route.list.always.size).toBe(0)
  })

  test("gains a hook step with the first listener and loses it with the last", async () => {
    const { planAt, serving } = await served()
    const { hooks } = serving.facts!
    const stop = hooks.hook("request", () => {})
    expect(planAt("/api/item").steps).toContain("request hook")
    const facts = serving.facts
    hooks.hook("request", () => {})()
    hooks.hook("error", () => {})()
    expect(serving.facts).toBe(facts)
    stop()
    expect(planAt("/api/item").steps).not.toContain("request hook")
  })
})

const root = (server: ServerDefinition): Partial<AppHandlerOptions> => ({
  serverRoot: [{ door: "server/index.ts", server }],
})

test("request next can retry when setting context throws", async () => {
  const middleware = defineMiddleware(({ next }) => {
    const context = {
      get x() {
        throw new Error("context")
      },
    }
    expect(() => next({ context })).toThrow("context")
    return next()
  })
  const handler = createAppHandler({ ...OPTIONS(), ...root({ middleware: [middleware] }) })
  expect(await (await handler.fetch(get("/api/item"))).json()).toEqual({ item: 1 })
})

describe("callback order inside next", () => {
  for (const outer of ["function", "request"])
    for (const kind of ["plain", "validated", "empty POST", "rewrite"])
      for (const fallsThrough of [true, false]) {
        test(`${outer} middleware around ${kind} with synchronous fallthrough ${fallsThrough}`, async () => {
          const order: string[] = []
          const outside = defineMiddleware(({ event, next }) => {
            try {
              const answer = next()
              event.context.x = 1
              return answer
            } finally {
              order.push("finally")
            }
          })
          const fall = defineMiddleware(() => {
            order.push("fall")
          })
          const method = kind === "empty POST" ? "POST" : "GET"
          const fn = defineHandler({
            route: "/target",
            method,
            middleware: [...(outer === "function" ? [outside] : []), ...(fallsThrough ? [fall] : [])],
            ...(kind === "validated"
              ? {
                  input: {
                    "~standard": {
                      version: 1 as const,
                      vendor: "test",
                      validate(value: unknown) {
                        order.push("validate")
                        return { value }
                      },
                    },
                  },
                }
              : {}),
            handler: (_input: unknown, { event }: HandlerContext) => {
              order.push("handler")
              return { x: event.context.x }
            },
          })
          const handler = createAppHandler({
            ...OPTIONS(),
            ...root({ middleware: outer === "request" ? [outside] : [] }),
            routeRules: { "/source": { rewrite: "/target" } },
            serverRoutes: [
              {
                name: "target",
                path: "/target",
                method,
                fn: { id: "0123456789abcdef", name: "target", file: "server/target.ts", export: "target", raw: false },
                handler: async () => ({ default: fn }),
              },
            ],
          })
          const run = () => handler.fetch(get(kind === "rewrite" ? "/source" : "/target", { method }))
          await (await run()).text()
          order.length = 0
          const response = await run()
          const checked = kind === "validated"
          if (fallsThrough) expect(order).toEqual(["fall", "finally", ...(checked ? ["validate"] : []), "handler"])
          else expect(order).toEqual(checked ? ["validate", "finally", "handler"] : ["handler", "finally"])
          expect(await response.json()).toEqual(fallsThrough || checked ? { x: 1 } : {})
        })
      }

  for (const rewritePage of [false, true])
    test(`request next reaches a page after its caller returns with rewrite ${rewritePage}`, async () => {
      const order: string[] = []
      const outside = defineMiddleware(({ next }) => {
        const answer = next()
        order.push("return")
        return answer
      })
      const handler = createAppHandler({
        ...OPTIONS(),
        ...root({ middleware: rewritePage ? [outside, defineMiddleware(() => rewrite("/about"))] : [outside] }),
        adapter: {
          render: async () => {
            order.push("render")
            return { body: "<p>about</p>" }
          },
        },
      })
      const response = await handler.fetch(get(rewritePage ? "/source" : "/about"))
      expect(response.status).toBe(200)
      expect(order).toEqual(["return", "render"])
    })
})

describe("app code that goes on after the answer", () => {
  afterEach(() => setReroute(undefined))

  /** An app whose `/api/pay` counts its calls. */
  const paying = (options: Partial<AppHandlerOptions>) => {
    const paid = { calls: 0 }
    const handler = createAppHandler({
      ...OPTIONS(),
      serverRoutes: rawRoutes([
        {
          name: "pay",
          path: "/api/pay",
          method: "POST",
          handler: async () => ({ default: eventHandler(() => ({ paid: ++paid.calls })) }),
        },
      ]),
      ...options,
    })
    return { paid, pay: (path = "/api/pay") => handler.fetch(get(path, { method: "POST" })) }
  }
  const TIMEOUT = { routeRules: { "/api/**": { timeout: 0.02 } } }
  const errorOf = (answer: Promise<unknown>) =>
    answer.then(
      () => undefined,
      (error: unknown) => error,
    )

  test("a next() called after the rule's timeout answered is refused, and the handler does not run", async () => {
    const released = Promise.withResolvers<void>()
    const late = Promise.withResolvers<unknown>()
    const { paid, pay } = paying({
      ...TIMEOUT,
      ...root({
        middleware: [
          defineMiddleware(async ({ next }) => {
            await released.promise
            const answer = next()
            late.resolve(errorOf(answer))
            return answer
          }),
        ],
      }),
    })
    expect((await pay()).status).toBe(504)
    released.resolve()
    expect(await late.promise).toMatchObject({ code: "HAMUR_E2170" })
    expect(paid.calls).toBe(0)
  })

  test("a next() called after the middleware itself answered is refused", async () => {
    const released = Promise.withResolvers<void>()
    const late = Promise.withResolvers<unknown>()
    const { paid, pay } = paying(
      root({
        middleware: [
          defineMiddleware(({ next }) => {
            void released.promise.then(() => late.resolve(errorOf(next())))
            return { answered: true }
          }),
        ],
      }),
    )
    expect(await (await pay()).json()).toEqual({ answered: true })
    released.resolve()
    expect(await late.promise).toMatchObject({ code: "HAMUR_E2170" })
    expect(paid.calls).toBe(0)
  })

  test("a server middleware or a reroute slower than the rule's timeout does not reach the handler", async () => {
    const released = Promise.withResolvers<void>()
    const file = paying({
      ...TIMEOUT,
      serverMiddleware: [
        { name: "slow", handler: async () => ({ default: eventHandler(() => released.promise) as never }) },
      ],
    })
    expect((await file.pay()).status).toBe(504)
    setReroute({ input: () => released.promise.then(() => undefined) })
    const rerouted = paying(TIMEOUT)
    expect((await rerouted.pay()).status).toBe(504)
    released.resolve()
    await Bun.sleep(20)
    expect([file.paid.calls, rerouted.paid.calls]).toEqual([0, 0])
  })

  test("a rewrite returned after the rule's timeout answered does not reach the handler", async () => {
    const released = Promise.withResolvers<void>()
    const { paid, pay } = paying({
      ...TIMEOUT,
      ...root({
        middleware: [
          defineMiddleware(async () => {
            await released.promise
            return rewrite("/api/pay")
          }),
        ],
      }),
    })
    expect((await pay("/api/start")).status).toBe(504)
    released.resolve()
    await Bun.sleep(20)
    expect(paid.calls).toBe(0)
  })

  test("a rewrite's target that runs as the timeout answers does not reach its handler", async () => {
    const released = Promise.withResolvers<void>()
    const late = Promise.withResolvers<unknown>()
    const { paid, pay } = paying({
      ...TIMEOUT,
      ...root({
        middleware: [
          defineMiddleware(() => rewrite("/api/pay")),
          defineMiddleware(async ({ next }) => {
            await released.promise
            const answer = next()
            late.resolve(errorOf(answer))
            return answer
          }),
        ],
      }),
    })
    expect((await pay("/api/start")).status).toBe(504)
    released.resolve()
    expect(await late.promise).toMatchObject({ code: "HAMUR_E2170" })
    expect(paid.calls).toBe(0)
  })

  test("a next() kept by the middleware that rewrote is refused while the target runs", async () => {
    let kept: (() => Promise<unknown>) | undefined
    let refused: unknown
    const { paid, pay } = paying(
      root({
        middleware: [
          defineMiddleware(({ next }) => {
            kept = () => next()
            return rewrite("/api/other")
          }),
          defineMiddleware(async () => {
            refused = await errorOf(kept!())
            return { held: true }
          }),
        ],
      }),
    )
    expect(await (await pay()).json()).toEqual({ held: true })
    expect(refused).toMatchObject({ code: "HAMUR_E2170" })
    expect(paid.calls).toBe(0)
  })

  test("a next() called in time reaches the handler", async () => {
    const { paid, pay } = paying({
      routeRules: { "/api/**": { timeout: 30 } },
      ...root({ middleware: [defineMiddleware(({ next }) => next())] }),
    })
    expect(await (await pay()).json()).toEqual({ paid: 1 })
    expect(paid.calls).toBe(1)
  })
})

test("every kind of rewrite renders its target in an app with request middleware", async () => {
  const rewriting = (name: string, path: string, middleware: () => unknown): LazyRoute => ({
    ...page(name, path),
    component: async () => ({ default: name, meta: { middleware: [middleware] } }) as never,
  })
  setReroute({ input: (url) => (url.pathname === "/mapped" ? "/login" : undefined) })
  try {
    const handler = createAppHandler({
      ...OPTIONS(),
      routes: [
        page("login", "/login"),
        rewriting("admin", "/admin", () => rewrite("/login", { status: 401 })),
        rewriting("twice", "/twice", () => rewrite("/admin")),
      ],
      routeRules: { "/ruled": { rewrite: "/login" }, "/ruled-twice": { rewrite: "/admin" } },
      serverMiddleware: [
        {
          name: "file",
          handler: async () => ({
            default: eventHandler((event) => {
              if (event.url.pathname === "/file") throw rewrite("/login")
            }) as never,
          }),
        },
      ],
      ...root({
        middleware: [
          defineMiddleware(({ next }) => next()),
          defineMiddleware(({ event }) => (event.url.pathname === "/listed" ? rewrite("/login") : undefined)),
        ],
      }),
    })
    const answered: Record<string, [number, boolean]> = {}
    for (const path of ["/admin", "/twice", "/ruled", "/ruled-twice", "/mapped", "/file", "/listed"]) {
      const answer = await handler.fetch(get(path, { headers: { accept: "text/html" } }))
      answered[path] = [answer.status, (await answer.text()).includes("<p>login</p>")]
    }
    expect(answered).toEqual({
      "/admin": [401, true],
      "/twice": [401, true],
      "/ruled": [200, true],
      "/ruled-twice": [401, true],
      "/mapped": [200, true],
      "/file": [200, true],
      "/listed": [200, true],
    })
  } finally {
    setReroute(undefined)
  }
})

test("a rewrite's target has the app's body limit, not the one assertBodySize() set before it", async () => {
  const handler = createAppHandler({
    ...OPTIONS(),
    serverRoutes: rawRoutes([
      {
        name: "echo",
        path: "/api/echo",
        method: "POST",
        handler: async () => ({ default: eventHandler((event) => readBody(event)) }),
      },
    ]),
    ...root({
      middleware: [
        defineMiddleware(({ event }) => {
          assertBodySize(event, 4)
          return rewrite("/api/echo")
        }),
      ],
    }),
  })
  const body = { text: "longer than four bytes" }
  const answer = await handler.fetch(
    get("/start", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
  )
  expect([answer.status, await answer.json()]).toEqual([200, body])
})

test("an unsafe request that reaches notFound() of a custom pipeline past the API stages gets the JSON 404", async () => {
  const missing = async (fetch: PipelineFetch, path: string) => {
    const handler = createAppHandler({
      ...OPTIONS(),
      serverRoutes: rawRoutes([
        {
          name: "legacy",
          path: "/old/:x",
          handler: async () => ({ default: fromNodeHandler((_req, _res, next) => next()) }),
        },
      ]),
      ...root({ fetch }),
    })
    const answer = await handler.fetch(get(path, { method: "POST", headers: { accept: "*/*" } }))
    return [answer.status, answer.headers.get("content-type")?.includes("json")]
  }
  expect(await missing(pipeline(middleware(), notFound()), "/missing")).toEqual([404, true])
  expect(await missing(pipeline(serverRoutes(), notFound()), "/old/gone")).toEqual([404, true])
})

test("a beforeResponse hook added while a request runs is called for that request", async () => {
  const seen: number[] = []
  const handler: ReturnType<typeof createAppHandler> = createAppHandler({
    ...OPTIONS(),
    serverRoutes: rawRoutes([
      {
        name: "adds",
        path: "/adds",
        handler: async () => ({
          default: eventHandler(() => {
            handler.hooks.hookOnce("beforeResponse", (_event, response) => void seen.push(response.status))
            return { added: true }
          }),
        }),
      },
    ]),
  })
  expect(await (await handler.fetch(get("/adds"))).json()).toEqual({ added: true })
  expect(seen).toEqual([200])
})

const HEALTH = { server: { health: { path: "/up" } } }

test("while the plugins start, the health path answers and every other request waits for them", async () => {
  const { promise, resolve } = Promise.withResolvers<void>()
  const handler = createAppHandler({ ...OPTIONS(), ...HEALTH, ...withPlugin(() => promise) })
  let answered = false
  const waiting = handler.fetch(get("/api/item")).then((response) => {
    answered = true
    return response
  })
  const starting = await handler.fetch(get("/up"))
  expect([starting.status, await starting.json()]).toEqual([503, { status: "starting" }])
  expect(answered).toBe(false)
  resolve()
  expect(await (await waiting).json()).toEqual({ item: 1 })
  const ready = await handler.fetch(get("/up"))
  expect([ready.status, await ready.json()]).toEqual([200, { status: "ok" }])
})

test("after a failed start every path but the health path answers its error", async () => {
  const handler = createAppHandler({
    ...OPTIONS(),
    ...HEALTH,
    ...withPlugin(() => {
      throw new Error("no database")
    }),
  })
  for (const path of ["/api/item", "/about", "/nope", "/api/item"])
    expect((await handler.fetch(get(path))).status).toBe(500)
  expect(await (await handler.fetch(get("/up"))).json()).toEqual({ status: "starting" })
})

describe("the answer of a returned value", () => {
  afterEach(() => composeEverything(false))

  const answering = (
    handle: (event: HamurEvent) => { item: number },
    options: Partial<AppHandlerOptions> = {},
    raw = false,
  ) =>
    createAppHandler({
      ...OPTIONS(),
      serverRoutes: [
        {
          name: "value",
          path: "/api/value",
          method: "GET",
          fn: { id: "0123456789abcdef", name: "value", file: "server/value.ts", export: "value", raw },
          handler: async () => ({
            default: defineHandler({
              raw,
              method: "GET",
              route: "/api/value",
              handler: (_input: unknown, { event }: HandlerContext) => handle(event),
            }),
          }),
        },
      ],
      ...options,
    })

  /** How many `Response`s are made while `run` runs. */
  const responses = async (run: () => Promise<unknown>) => {
    const Original = globalThis.Response
    let made = 0
    globalThis.Response = new Proxy(Original, {
      construct(target, args) {
        made++
        return new target(...(args as ConstructorParameters<typeof Response>))
      },
    })
    try {
      await run()
    } finally {
      globalThis.Response = Original
    }
    return made
  }

  const headersOf = async (
    handler: ReturnType<typeof createAppHandler>,
    platform?: Parameters<typeof handler.fetch>[1],
  ) => {
    const answer = await handler.fetch(get("/api/value"), platform)
    await answer.text()
    return Object.fromEntries(answer.headers)
  }

  test("is one Response with the headers every step gives it, when the handler set none", async () => {
    const handler = answering(() => ({ item: 1 }))
    const headers = await headersOf(handler)
    expect(headers["content-type"]).toBe("application/json; charset=utf-8")
    expect(headers["x-content-type-options"]).toBe("nosniff")
    expect(await responses(() => handler.fetch(get("/api/value")))).toBe(1)
    composeEverything(true)
    expect(await headersOf(answering(() => ({ item: 1 })))).toEqual(headers)
  })

  test("raw JSON keeps the event status and isolates default and custom headers across requests", async () => {
    let count = 0
    const handler = answering(
      (event) => {
        event.response.status = 201
        event.response.statusText = "Stored"
        if (++count === 2) {
          setHeader(event, "content-type", "application/vnd.item+json")
          setHeader(event, "x-content-type-options", "own")
        }
        return { item: count }
      },
      {},
      true,
    )
    for (const item of [1, 2, 3]) {
      const answer = await handler.fetch(get("/api/value"))
      expect(answer.status).toBe(201)
      expect(answer.statusText).toBe("Stored")
      expect(answer.headers.get("content-type")).toBe(
        item === 2 ? "application/vnd.item+json" : "application/json; charset=utf-8",
      )
      expect(answer.headers.get("x-content-type-options")).toBe(item === 2 ? "own" : "nosniff")
      answer.headers.set("x-content-type-options", "changed")
      expect(await answer.json()).toEqual({ item })
    }
  })

  test("request middleware sees raw JSON before security headers are added", async () => {
    let observed: string | null | undefined
    const middleware = defineMiddleware(async ({ next }) => {
      const answer = (await next()) as Response
      observed = answer.headers.get("x-content-type-options")
      return answer
    })
    const handler = answering(() => ({ item: 1 }), root({ middleware: [middleware] }), true)
    const headers = await headersOf(handler)
    expect(observed).toBeNull()
    expect(headers["x-content-type-options"]).toBe("nosniff")
  })

  test("keeps the headers the handler set, one of them a security header", async () => {
    const headers = await headersOf(
      answering((event) => {
        event.response.headers.set("x-content-type-options", "own")
        event.response.headers.set("x-own", "1")
        return { item: 1 }
      }),
    )
    expect(headers).toMatchObject({ "x-content-type-options": "own", "x-own": "1" })
  })

  for (const kind of ["private", "borrowed", "assigned"] as const)
    test(`next sees the handler headers and applies only later changes to ${kind} headers`, async () => {
      const middleware = defineMiddleware(async ({ event, next }) => {
        if (kind === "assigned") event.response.headers = new Headers()
        setHeader(event, "x-same", "initial")
        const saved = kind === "private" ? undefined : event.response.headers
        const answer = (await next()) as Response
        answer.headers.set("x-same", "own")
        if (saved) {
          expect(event.response.headers).toBe(saved)
          Headers.prototype.set.call(saved, "x-later", "one")
        } else setHeader(event, "x-later", "one")
        setHeader(event, "x-same", "initial")
        return answer
      })
      const outer = defineMiddleware(async ({ event, next }) => {
        const answer = (await next()) as Response
        expect(answer.headers.get("x-later")).toBe("one")
        event.response.headers.append("x-later", "two")
        event.response.headers.append("set-cookie", "a=1")
        event.response.headers.append("set-cookie", "b=2")
        return answer
      })
      const handler = answering(
        (event) => {
          setHeader(event, "set-cookie", "a=1")
          return { item: 1 }
        },
        root({ middleware: [outer, middleware] }),
      )
      const answer = await handler.fetch(get("/api/value"))
      expect(answer.headers.get("x-same")).toBe("own")
      expect(answer.headers.get("x-later")).toBe("one, two")
      expect(answer.headers.getSetCookie()).toEqual(["a=1", "b=2"])
    })

  for (const initial of [true, false])
    test(`a replacement after next keeps cookie writes during serialization with initial headers ${initial}`, async () => {
      const middleware = defineMiddleware(async ({ event, next }) => {
        if (initial) setHeader(event, "x-a", "1")
        await next()
        return {
          toJSON() {
            setCookie(event, "sid", "1")
            return {}
          },
        }
      })
      const handler = answering(() => ({ item: 1 }), root({ middleware: [middleware] }))
      const answer = await handler.fetch(get("/api/value"))
      expect(answer.headers.get("x-a")).toBe(initial ? "1" : null)
      expect(answer.headers.getSetCookie().map((line) => line.split(";")[0])).toEqual(["sid=1"])
    })

  test("a replacement after next keeps native header changes and deletions during serialization", async () => {
    const middleware = defineMiddleware(async ({ event, next }) => {
      setHeader(event, "x-remove", "old")
      await next()
      return {
        toJSON() {
          event.response.headers.set("x-new", "1")
          event.response.headers.delete("x-remove")
          return {}
        },
      }
    })
    const answer = await answering(() => ({ item: 1 }), root({ middleware: [middleware] })).fetch(get("/api/value"))
    expect(answer.headers.get("x-new")).toBe("1")
    expect(answer.headers.has("x-remove")).toBe(false)
  })

  test("a rewrite after next keeps only the cookie written during target serialization", async () => {
    const middleware = defineMiddleware(async ({ event, next }) => {
      setCookie(event, "sid", "old")
      await next()
      return rewrite("/api/value?target=1")
    })
    const handler = answering(
      (event) =>
        Object.defineProperty({ item: 1 }, "toJSON", {
          value() {
            if (event.url.search) setCookie(event, "sid", "new")
            return { item: 1 }
          },
        }),
      root({ middleware: [middleware] }),
    )
    const answer = await handler.fetch(get("/api/value"))
    expect(answer.status).toBe(200)
    expect(answer.headers.getSetCookie().map((line) => line.split(";")[0])).toEqual(["sid=new"])
  })

  test("a change of the whole event header list after next keeps the original response fields", async () => {
    const middleware = defineMiddleware(async ({ event, next }) => {
      const before = event.response.headers
      before.set("x-kept", "first")
      const answer = await next()
      event.response.headers = new Headers({ "x-new": "after" })
      before.set("x-new", "after")
      return answer
    })
    expect(await headersOf(answering(() => ({ item: 1 }), root({ middleware: [middleware] })))).toMatchObject({
      "x-new": "after",
      "x-kept": "first",
    })
  })

  test("has the validator a route rule set, which a conditional request is answered by", async () => {
    const handler = answering(() => ({ item: 1 }), { routeRules: { "/api/**": { headers: { etag: '"one"' } } } })
    const answer = await handler.fetch(get("/api/value", { headers: { "if-none-match": '"one"' } }))
    expect(answer.status).toBe(304)
  })

  test("has the cache headers of its isr, not one server.securityHeaders names", async () => {
    const handler = answering(() => ({ item: 1 }), {
      runtime: { name: "netlify" },
      cdnCacheHeader: "netlify-cdn-cache-control",
      routeRules: { "/api/value": { isr: 60 } },
      server: { securityHeaders: { "x-frame-options": "DENY", "cache-control": "no-store" } },
    })
    expect(await headersOf(handler)).toMatchObject({
      "cache-control": "public, max-age=0, must-revalidate",
      "netlify-cdn-cache-control": "public, durable, s-maxage=60, stale-while-revalidate=31536000",
      "x-frame-options": "DENY",
    })
  })

  test("has the validator server.securityHeaders names, which a conditional request is answered by", async () => {
    const date = "Thu, 01 Jan 2026 00:00:00 GMT"
    for (const [name, value, condition] of [
      ["etag", '"one"', "if-none-match"],
      ["last-modified", date, "if-modified-since"],
    ] as const) {
      const handler = answering(() => ({ item: 1 }), { server: { securityHeaders: { [name]: value } } })
      const answer = await handler.fetch(get("/api/value", { headers: { [condition]: value } }))
      expect([name, answer.status]).toEqual([name, 304])
    }
  })

  test("keeps the headers of a cors rule when the handler assigns a spread of event.response", async () => {
    const handler = answering(
      (event) => {
        event.response = { ...event.response, status: 202 }
        return { item: 1 }
      },
      { routeRules: { "/api/**": { cors: true } } },
    )
    const answer = await handler.fetch(get("/api/value", { headers: { origin: "https://other.example" } }))
    expect([answer.status, answer.headers.get("access-control-allow-origin")]).toEqual([202, "*"])
  })

  test("has no security header yet where a middleware reads it from next()", async () => {
    let seen: string | null | undefined
    const headers = await headersOf(
      answering(() => ({ item: 1 }), {
        ...root({
          middleware: [
            defineMiddleware(async ({ next }) => {
              const answer = (await next()) as Response
              seen = answer.headers.get("x-content-type-options")
              return answer
            }),
          ],
        }),
      }),
    )
    expect(seen).toBeNull()
    expect(headers["x-content-type-options"]).toBe("nosniff")
  })

  test("has the request id and after work a beforeResponse hook asks for", async () => {
    const ran: string[] = []
    const handler = answering(() => ({ item: 1 }))
    handler.hooks.hook("beforeResponse", (event) => {
      getRequestId(event)
      after(event, () => void ran.push("after"))
    })
    const headers = await headersOf(handler)
    expect(headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/)
    await Bun.sleep(10)
    expect(ran).toEqual(["after"])
  })

  test("calls the platform's waitUntil once, with no afterResponse hook", async () => {
    let waits = 0
    await headersOf(
      answering(() => ({ item: 1 })),
      { waitUntil: () => void waits++ },
    )
    expect(waits).toBe(1)
  })

  test("runs an after() called once it was handed back at once", async () => {
    const ran: string[] = []
    let event!: HamurEvent
    await headersOf(
      answering((given) => {
        event = given
        return { item: 1 }
      }),
    )
    after(event, () => void ran.push("late"))
    await Bun.sleep(10)
    expect(ran).toEqual(["late"])
  })
})

test("a guarded path under a param and a catch-all asks for its password in every spelling", async () => {
  const handler = createAppHandler({
    ...OPTIONS(),
    serverRoutes: rawRoutes([
      { name: "user", path: "/users/:id", handler: async () => ({ default: eventHandler(() => ({ user: true })) }) },
    ]),
    routeRules: {
      "/users/root": { basicAuth: { username: "a", password: "b" } },
      "/docs/secret/**": { basicAuth: { username: "a", password: "b" } },
      "/shut": { ipRestriction: { allow: ["203.0.113.1"] } },
      "/open": { rewrite: "/users/root" },
    },
  })
  const status = async (path: string, method = "GET") =>
    (await handler.fetch(get(path, { method }), { address: "203.0.113.7" })).status
  for (const path of ["/users/root", "/users/root/", "/users/%72oot", "/docs/secret", "/docs/secret/a//b", "/open"])
    expect([path, await status(path)]).toEqual([path, 401])
  expect(await status("/users/root", "PURGE")).toBe(401)
  expect(await status("/shut")).toBe(403)
  expect([await status("/users/1"), await status("/docs/a")]).toEqual([200, 200])
})

test("getRouteRules gives the rule a plan settled, the target's after a rewrite", async () => {
  const handler = createAppHandler({
    ...OPTIONS(),
    serverRoutes: rawRoutes(
      ["/api/ruled", "/other/ruled"].map((path) => ({
        name: path,
        path,
        handler: async () => ({ default: eventHandler((event) => getRouteRules(event)) }),
      })),
    ),
    routeRules: {
      "/api/**": { headers: { "x-api": "1" } },
      "/api/ruled": { bodyLimit: 9 },
      "/from": { rewrite: "/api/ruled", headers: { "x-from": "1" } },
    },
  })
  const answer = async (path: string) => handler.fetch(get(path))
  const ruled = { headers: { "x-api": "1" }, bodyLimit: 9 }
  expect(await (await answer("/api/ruled")).json()).toEqual(ruled)
  expect(await (await answer("/other/ruled")).json()).toEqual({})
  const rewritten = await answer("/from")
  expect([rewritten.headers.get("x-from"), rewritten.headers.get("x-api")]).toEqual(["1", "1"])
  expect(await rewritten.json()).toEqual(ruled)
})

test("a route no access rule can reach has no step for one", async () => {
  const { planAt } = await served({ routeRules: { "/office/**": { ipRestriction: { allow: ["10.0.0.0/8"] } } } })
  const { steps } = planAt("/api/item")
  expect(steps.filter((name) => name === "access rules" || name === "cdn tags")).toEqual([])
})

test("a request hook added after the start runs from the next request", async () => {
  const handler = createAppHandler(OPTIONS())
  await handler.fetch(get("/api/item"))
  let calls = 0
  const stop = handler.hooks.hook("request", () => void calls++)
  await handler.fetch(get("/api/item"))
  stop()
  await handler.fetch(get("/api/item"))
  expect(calls).toBe(1)
})

test("a late answer step belongs only to its request while another call of the same route is suspended", async () => {
  const started = Promise.withResolvers<void>()
  const resume = Promise.withResolvers<void>()
  const done = Promise.withResolvers<void>()
  const seen: string[] = []
  const current = () => useEvent()
  const handler = createAppHandler({
    ...OPTIONS(),
    asyncContext: () => new AsyncLocalStorage<RequestStore>(),
    serverRoutes: rawRoutes([
      {
        name: "overlap",
        path: "/overlap",
        handler: async () => ({
          default: eventHandler(async (event) => {
            if (event.url.search) {
              event.params.token = "first"
              started.resolve()
              await resume.promise
              return new Response(current() === event ? (event.params.token as string) : "wrong event")
            }
            const earlier = event.params.token
            event.params.token = "second"
            return { earlier: earlier ?? null }
          }),
        }),
      },
    ]),
  })
  const first = handler.fetch(get("/overlap?wait"))
  await started.promise
  handler.hooks.hookOnce("beforeResponse", (event) => {
    getRequestId(event)
    after(event, () => {
      seen.push("after")
      if (seen.length === 2) done.resolve()
    })
    onDispose(event, () => {
      seen.push("dispose")
      if (seen.length === 2) done.resolve()
    })
  })
  const second = await handler.fetch(get("/overlap"))
  resume.resolve()
  expect(await second.json()).toEqual({ earlier: null })
  expect(second.headers.has("x-request-id")).toBe(true)
  const response = await first
  expect(await response.text()).toBe("first")
  expect(response.headers.has("x-request-id")).toBe(false)
  expect(response.headers.get("x-content-type-options")).toBe("nosniff")
  await done.promise
  expect(seen.sort()).toEqual(["after", "dispose"])
})

test("writing to an exact route's empty params stays with that request", async () => {
  const handler = createAppHandler({
    ...OPTIONS(),
    serverRoutes: rawRoutes([
      {
        name: "exact",
        path: "/exact",
        handler: async () => ({
          default: eventHandler((event) => {
            const previous = event.params.local
            event.params.local = "written"
            return { previous: previous ?? null }
          }),
        }),
      },
    ]),
  })
  for (let i = 0; i < 3; i++) expect(await (await handler.fetch(get("/exact"))).json()).toEqual({ previous: null })
})

test("two rewrites keep one event while a nested fetch gets its own request and answer", async () => {
  let original: HamurEvent | undefined
  let id = ""
  const handler = createAppHandler({
    ...OPTIONS(),
    asyncContext: () => new AsyncLocalStorage<RequestStore>(),
    routeRules: {
      "/from": { rewrite: "/middle", headers: { "x-from": "yes" } },
      "/middle": { rewrite: "/end" },
      "/end": { headers: { "x-end": "yes" } },
      "/inner": { headers: { "x-inner": "yes" } },
    },
    serverRoutes: rawRoutes([
      {
        name: "end",
        path: "/end",
        handler: async () => ({
          default: eventHandler(async (event) => {
            const inner = await $fetch("/inner")
            return { same: event === original && useEvent() === event, path: event.url.pathname, inner }
          }),
        }),
      },
      {
        name: "inner",
        path: "/inner",
        handler: async () => ({
          default: eventHandler((event) => ({
            own: event !== original && event === useEvent(),
            path: event.url.pathname,
          })),
        }),
      },
    ]),
  })
  handler.hooks.hookOnce("request", (event) => {
    original = event
    id = getRequestId(event)
  })
  const response = await handler.fetch(get("/from"))
  expect(await response.json()).toEqual({ same: true, path: "/end", inner: { own: true, path: "/inner" } })
  expect(response.headers.get("x-request-id")).toBe(id)
  expect(response.headers.get("x-from")).toBe("yes")
  expect(response.headers.get("x-end")).toBe("yes")
  expect(response.headers.has("x-inner")).toBe(false)
})

test("the plan shared under an app matcher keeps each route's terminal and each call's params separate", async () => {
  setParamMatchers({ known: { file: "app/params/known.ts", match: () => true } })
  try {
    const { fetch, planAt } = await served({
      routes: [{ ...page("item", "/items/:id"), matchers: { id: "known" } }],
      serverRoutes: rawRoutes(
        ["a", "b"].map((name) => ({
          name,
          path: "/api/" + name + "/:id",
          method: "GET",
          handler: async () => ({ default: eventHandler((event) => ({ name, id: event.params.id })) }),
        })),
      ),
    })
    expect(planAt("/api/a/1")).toBe(planAt("/api/b/2"))
    const answers = await Promise.all(
      ["a/1", "b/2", "a/3"].map(async (path) => (await fetch(get("/api/" + path))).json()),
    )
    expect(answers).toEqual([
      { name: "a", id: "1" },
      { name: "b", id: "2" },
      { name: "a", id: "3" },
    ])
  } finally {
    setParamMatchers({})
  }
})

function jsonPost() {
  return createAppHandler({
    ...OPTIONS(),
    server: { maxBodySize: 8 },
    serverRoutes: [
      {
        name: "echo",
        path: "/echo",
        method: "POST",
        fn: { id: "0123456789abcdef", name: "echo", file: "server/echo.ts", export: "echo", raw: false },
        handler: async () => ({
          default: defineHandler({ method: "POST", route: "/echo", handler: (input: { x: number }) => input }),
        }),
      },
    ],
  })
}

test("in dev the 500 of a route's first requests shows the stack of what the handler threw", async () => {
  const thrown = new Error("no table")
  const shown: unknown[] = []
  for (const method of ["GET", "POST"] as const) {
    const handler = createAppHandler({
      ...OPTIONS(),
      dev: true,
      writeLine: () => {},
      errorStack: async (error: unknown) => {
        shown.push(error)
        return ["at late (server/late.ts:1:1)"]
      },
      serverRoutes: [
        {
          name: "late",
          path: "/late",
          method,
          fn: { id: "0123456789abcdef", name: "late", file: "server/late.ts", export: "late", raw: false },
          handler: async () => ({
            default: defineHandler({
              method,
              route: "/late",
              handler: async () => {
                await Promise.resolve()
                throw thrown
              },
            }),
          }),
        },
      ],
    })
    const send = () =>
      handler.fetch(
        get("/late", {
          method,
          headers: { accept: "application/json", "content-type": "application/json" },
          ...(method === "POST" ? { body: "{}" } : {}),
        }),
      )
    const answers = [...(await Promise.all([send(), send()])), await send()]
    expect(answers.map((answer) => answer.status)).toEqual([500, 500, 500])
  }
  expect(shown).toHaveLength(6)
  for (const error of shown) expect(error).toBe(thrown)
})

test("JSON route checks the declared length and the bytes it actually receives", async () => {
  const handler = jsonPost()
  const send = async (length: string[], body = '{"x":1}', chunked = false) => {
    const headers = new Headers({ "content-type": "application/json" })
    for (const value of length) headers.append("content-length", value)
    if (chunked) headers.set("transfer-encoding", "chunked")
    const sent = chunked
      ? new ReadableStream<Uint8Array>({
          start(controller) {
            const bytes = new TextEncoder().encode(body)
            controller.enqueue(bytes.slice(0, 4))
            controller.enqueue(bytes.slice(4))
            controller.close()
          },
        })
      : body
    const response = await handler.fetch(get("/echo", { method: "POST", headers, body: sent }))
    return response.status === 200 ? await response.json() : response.status
  }
  for (const lengths of [[], ["7"], ["7", "7"], ["bad"], ["2"]]) {
    expect(await send(lengths)).toEqual({ x: 1 })
    expect(await send(lengths, '{"x":1234}')).toBe(413)
  }
  expect(await send(["9"])).toBe(413)
  expect(await send([], '{"x":1}', true)).toEqual({ x: 1 })
  expect(await send([], '{"x":1234}', true)).toBe(413)
})

test("only JSON reaches a JSON route and cross-origin forms still stop at the origin check", async () => {
  const handler = jsonPost()
  const send = (type: string) =>
    handler.fetch(
      get("/echo", {
        method: "POST",
        body: '{"x":1}',
        headers: { "content-type": type, origin: "https://other.example" },
      }),
    )
  for (const type of [
    "application/json",
    "APPLICATION/JSON",
    "application/json;charset=utf-8",
    " Application/JSON  ; charset=UTF-8 ",
  ]) {
    const response = await send(type)
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ x: 1 })
  }
  for (const type of ["application/json, text/plain", "text/plain, application/json", "application/ json"]) {
    const response = await send(type)
    expect(response.status).toBe(415)
    expect(response.headers.get("accept-post")).toBe("application/json")
  }
  for (const type of ["text/plain", "multipart/form-data; boundary=a", "application/x-www-form-urlencoded"]) {
    expect((await send(type)).status).toBe(403)
  }
})

test("the compiled GET binds once, honors hooks and defers to middleware on the loaded definition", async () => {
  const bound: string[] = []
  const ran: string[] = []
  const guard = defineMiddleware({ server: () => ({ allowed: false }) })
  const { fetch, setupContext } = await served({
    serverRoutes: ["open", "guarded"].map((name) => {
      const path = "/api/" + name
      const fn = defineHandler({
        method: "GET",
        route: path,
        ...(name === "guarded" ? { middleware: [guard] } : {}),
        handler: () => ({ allowed: true }),
      })
      nameServerFunction(fn, {
        id: name,
        label: name,
        url: path,
        bindGet: (handler) => {
          bound.push(name)
          return () => {
            ran.push(name)
            return handler()
          }
        },
      })
      return {
        name,
        path,
        method: "GET",
        fn: { id: name, name, file: "server/routes.ts", export: name, raw: false },
        handler: async () => ({ default: fn }),
      }
    }),
  })
  expect(await (await fetch(get("/api/open"))).json()).toEqual({ allowed: true })
  setupContext.hooks.hook("beforeResponse", (_, response) => {
    response.headers.set("x-hook", "active")
  })
  expect((await fetch(get("/api/open"))).headers.get("x-hook")).toBe("active")
  expect(await (await fetch(get("/api/guarded"))).json()).toEqual({ allowed: false })
  expect(bound).toEqual(["open"])
  expect(ran).toEqual(["open", "open"])
})

test("long synchronous request and answer chains stay synchronous and use bounded stack space", () => {
  const count = 20_000
  const ctx = trail()
  const response = new Response()
  const request = compose(Array<BeforeStep<Trail>>(count).fill(before("open", () => undefined)))
  expect(request(ctx, () => response)).toBe(response)
  const finish: AnswerStep<Trail> = {
    name: "finish",
    segment: "finish",
    run(ctx, answer) {
      ctx.seen.push(this.name)
      return answer
    },
  }
  expect(composeAnswer(Array<AnswerStep<Trail>>(count).fill(finish))(ctx, response)).toBe(response)
  expect(ctx.seen).toHaveLength(2 * count)
  expect(ctx.seen[count]).toBe("finish")
})

test("concurrent continuations resume independently after a pending step", async () => {
  const ctx = trail()
  const wrap: AroundStep<Trail> = {
    name: "wrap",
    kind: "around",
    async run(_ctx, next) {
      const both = await Promise.all([textOf(next()), textOf(next())])
      return new Response(both.join(" "))
    },
  }
  const plan = compose([wrap, before("wait", async () => undefined), before("end", named("answer"))])
  expect(await textOf(plan(ctx, named("tail")))).toBe("answer answer")
  expect(ctx.seen).toEqual(["wait", "wait", "end", "end"])
})

test("exact GET dispatch keeps each request's params, URL and response separate", async () => {
  const { serving, fetch, setupContext } = await served({
    serverRoutes: rawRoutes([
      {
        name: "item",
        path: "/api/item",
        method: "GET",
        handler: async () => ({
          default: eventHandler(async (event) => {
            const id = event.request.headers.get("x-id") ?? "first"
            const previous = event.params.id
            event.params.id = id
            event.url.searchParams.set("id", id)
            await Promise.resolve()
            return { id: event.params.id, previous, url: event.url.href }
          }),
        }),
      },
    ]),
  })
  const table = serving.facts!.dispatches
  expect(table.has("http://localhost/api/item")).toBe(true)
  await Promise.all(
    ["a", "b", "c"].map(async (id) => {
      const response = await fetch(get("/api/item", { headers: { "x-id": id } }))
      expect(await response.json()).toEqual({ id, url: "http://localhost/api/item?id=" + id })
    }),
  )
  const query = await fetch(get("/api/item?private=value"))
  expect(await query.json()).toEqual({ id: "first", url: "http://localhost/api/item?private=value&id=first" })
  expect((await fetch(get("/api/item", { method: "POST" }))).status).toBe(405)
  expect((await fetch(get("/api/item", { method: "HEAD" }))).body).toBeNull()
  expect([...table.keys()]).toEqual(["http://localhost/api/item"])
  const elsewhere = await fetch(new Request("http://other.example/api/item?token=private"))
  expect(await elsewhere.json()).toEqual({ id: "first", url: "http://other.example/api/item?token=private&id=first" })
  expect([...table.keys()]).toEqual(["http://localhost/api/item", "http://other.example/api/item"])
  setupContext.hooks.hook("request", (event) => {
    event.response.headers.set("x-late", "yes")
  })
  expect(serving.facts!.dispatches).not.toBe(table)
  expect((await fetch(get("/api/item"))).headers.get("x-late")).toBe("yes")
})

test("parameterized routes and unknown paths never populate exact GET dispatch", async () => {
  const { serving, fetch } = await served({
    serverRoutes: rawRoutes([
      {
        name: "person",
        path: "/people/:id",
        method: "GET",
        handler: async () => ({ default: eventHandler((event) => ({ id: event.params.id })) }),
      },
    ]),
  })
  for (const id of ["1", "2"]) {
    expect(await (await fetch(get("/people/" + id))).json()).toEqual({ id })
  }
  expect(serving.facts!.dispatches.size).toBe(0)
})

describe("an unmatched request", () => {
  const json = "application/json"
  const miss = (accept = json, method = "GET") =>
    get("/site/missing", { method, headers: { accept, origin: "https://client.test" } })

  test("the default answer has the same body and headers as a reported miss, across clients and formats", async () => {
    const handler = createAppHandler({
      ...OPTIONS(),
      baseURL: "/site/",
      trailingSlash: "redirect",
      routeRules: { "/missing": { cors: { origin: ["https://client.test"] } } },
    })
    const answer = async (accept: string, method: string) => {
      const response = await handler.fetch(miss(accept, method))
      expect(response.status).toBe(404)
      expect(response.headers.get("vary")?.toLowerCase()).toContain("accept")
      expect(response.headers.get("access-control-allow-origin")).toBe("https://client.test")
      return [response.statusText, [...response.headers], await response.text()]
    }
    for (const accept of [json, "text/html", "*/*", "image/webp, text/html;q=0.8", json]) {
      for (const method of ["GET", "HEAD"]) {
        const plain = await answer(accept, method)
        const off = handler.hooks.hook("error", () => {})
        expect(plain).toEqual(await answer(accept, method))
        off()
      }
    }
    expect(await handler.fetch(miss(), { fallthrough: true })).toBeUndefined()
    const redirect = await handler.fetch(get("/site/about/?q=1"))
    expect([redirect.status, redirect.headers.get("location")]).toEqual([308, "/site/about?q=1"])
    const refused = await handler.fetch(get("/site/api/item", { method: "POST" }))
    expect([refused.status, refused.headers.get("allow")]).toEqual([405, "GET, HEAD"])
    expect((await handler.fetch(get("/site/%E0%A4%A"))).status).toBe(400)
  })

  test("an error listener installed during the request sees a fresh error, and its changes stop with it", async () => {
    const handler = createAppHandler(OPTIONS())
    const errors: unknown[] = []
    const listen = handler.hooks.hook("request", async () => {
      await Promise.resolve()
      handler.hooks.hookOnce("error", (error, event, context) => {
        errors.push(error)
        event.response.headers.set("x-phase", context.phase)
        ;(error as Error).message = "Changed"
      })
    })
    for (let n = 0; n < 2; n++) {
      const observed = await handler.fetch(miss())
      expect(observed.headers.get("x-phase")).toBe("render")
      expect(await observed.json()).toEqual({ status: 404, message: "Changed" })
    }
    expect(errors).toHaveLength(2)
    expect(errors[0]).not.toBe(errors[1])
    listen()
    expect(await (await handler.fetch(miss())).text()).toBe('{"status":404,"message":"Not Found"}')
  })

  test("request middleware can catch the miss before the error chain", async () => {
    const handler = createAppHandler({
      ...OPTIONS(),
      ...root({
        middleware: [
          defineMiddleware(async ({ next }) => {
            try {
              return await next()
            } catch (error) {
              return new Response((error as Error).message, { status: 410 })
            }
          }),
        ],
        error: () => new Response("mapped", { status: 418 }),
      }),
    })
    for (const accept of [json, "text/html"]) {
      const response = await handler.fetch(miss(accept))
      expect([response.status, await response.text()]).toEqual([410, "Not Found"])
    }
    const mapped = createAppHandler({
      ...OPTIONS(),
      ...root({ error: (error) => new Response((error as Error).message, { status: 418 }) }),
    })
    expect((await mapped.fetch(miss())).status).toBe(418)
  })

  test("only a logger that writes debug records receives a handled miss", async () => {
    for (const logLevel of ["silent", "info", "debug", "trace"] as const) {
      const records: unknown[] = []
      const handler = createAppHandler({
        ...OPTIONS(),
        server: { logLevel },
        ...withPlugin((server) =>
          server.addLogSink({
            write(record) {
              if (record.err) records.push([record.level, record.fields])
            },
          }),
        ),
      })
      await handler.fetch(miss())
      expect(records).toEqual(
        logLevel === "debug" || logLevel === "trace" ? [["debug", { phase: "render", status: 404 }]] : [],
      )
    }
  })
})

test("a step reads a thenable once and waits for promises of another realm", async () => {
  const calls: string[] = []
  const foreign = runInNewContext("Promise.resolve(undefined)") as Promise<undefined>
  expect(foreign instanceof Promise).toBe(false)
  const result = {
    get then() {
      calls.push("get")
      return function (this: unknown, resolve: (value: undefined) => void) {
        expect(this).toBe(result)
        calls.push("resolve")
        resolve(undefined)
      }
    },
  }
  const ctx = trail()
  const program = compose([
    before("thenable", () => result as unknown as Promise<undefined>),
    before("foreign", () => foreign),
    before("ready", named("ok")),
  ])
  const answer = run(program, ctx, () => new Response("failed"))
  expect(ctx.seen).toEqual(["thenable"])
  expect(await textOf(answer)).toBe("ok")
  expect(ctx.seen).toEqual(["thenable", "foreign", "ready"])
  expect(calls).toEqual(["get", "resolve"])
})

test("a synchronous failure and a rejection reach one catch, including a throwing then getter", async () => {
  const error = new Error("failed")
  for (const work of [
    () => {
      throw error
    },
    () => Promise.reject(error),
    () =>
      ({
        get then() {
          throw error
        },
      }) as unknown as Promise<undefined>,
  ]) {
    const seen: unknown[] = []
    const answer = run(compose([before("first", work), before("later", named("bad"))]), trail(), (_, raw) => {
      seen.push(raw)
      return new Response("caught")
    })
    expect(await textOf(answer)).toBe("caught")
    expect(seen).toEqual([error])
  }
})

test("synchronous spans end once, including empty work and a throw", () => {
  const spans: ReadonlySpan[] = []
  const trace = {
    tracer: { processor: { onEnd: (span: ReadonlySpan) => spans.push(span) } },
    span: { spanId: "parent" },
    traceId: "trace",
  } as unknown as TraceState
  expect(spanResult(trace, "empty", undefined, () => undefined)).toBeUndefined()
  expect(() =>
    spanResult(trace, "failed", undefined, () => {
      throw new Error("failed")
    }),
  ).toThrow("failed")
  expect(spans.map((span) => [span.name, span.endTime >= span.startTime, span.status.code])).toEqual([
    ["empty", true, "unset"],
    ["failed", true, "error"],
  ])
})

test("a thousand request middleware keep their unwind order and the caller's finally precedes the next middleware", async () => {
  const calls: number[] = []
  const handler = createAppHandler({
    ...OPTIONS(),
    ...root({
      middleware: Array.from({ length: 1000 }, (_, i) =>
        defineMiddleware(({ next }) => {
          try {
            return next().then((answer) => {
              calls.push(1000 + i)
              return answer
            })
          } finally {
            calls.push(i)
          }
        }),
      ),
    }),
  })
  expect((await handler.fetch(get("/api/item"))).status).toBe(200)
  expect(calls).toEqual([
    ...Array.from({ length: 1000 }, (_, i) => i),
    ...Array.from({ length: 1000 }, (_, i) => 1999 - i),
  ])
})

test("a local request started in a hook or middleware restores both stores before and after awaiting it", async () => {
  for (const site of ["request", "middleware"]) {
    const own = new AsyncLocalStorage<string>()
    const seen: string[] = []
    const check = (event: HamurEvent, phase: string) => {
      seen.push([phase, event === useEvent(), own.getStore()].join("/"))
    }
    function enter(event: HamurEvent) {
      if (event.url.search) {
        check(event, "inner")
        return
      }
      check(event, "start")
      const other = own.run("nested", () => handler.fetch(get("/api/item?inner")))
      check(event, "returned")
      return Promise.resolve(other).then(() => check(event, "resumed"))
    }
    const handler: ReturnType<typeof createAppHandler> = createAppHandler({
      ...OPTIONS(),
      asyncContext: () => new AsyncLocalStorage<RequestStore>(),
      ...root(
        site === "request"
          ? {
              plugins: [
                (server) => {
                  server.hooks.hook("request", enter)
                },
              ],
            }
          : { middleware: [defineMiddleware(({ event }) => enter(event))] },
      ),
    })
    await own.run("outer", () => handler.fetch(get("/api/item")))
    expect(seen).toEqual(["start/true/outer", "inner/true/nested", "returned/true/outer", "resumed/true/outer"])
    expect(own.getStore()).toBeUndefined()
  }
})

test("the handoff precedes afterResponse and after, even for an abort in a synchronous hook", async () => {
  const handler = createAppHandler(OPTIONS())
  const done = Promise.withResolvers<void>()
  const seen: string[] = []
  const controller = new AbortController()
  handler.hooks.hook("request", (event) => {
    after(event, () => {
      seen.push("after/" + eventInternals(event).handedOver)
      done.resolve()
    })
    controller.abort()
  })
  handler.hooks.hook("beforeResponse", (event) => {
    seen.push("before/" + event.request.signal.aborted)
  })
  handler.hooks.hook("afterResponse", (event) => {
    seen.push("hook/" + eventInternals(event).handedOver)
  })
  await handler.fetch(get("/api/item", { signal: controller.signal }))
  await done.promise
  expect(seen).toEqual(["before/true", "hook/true", "after/true"])
})

test("a request middleware can drop the promise of a throwing next and still return its answer", async () => {
  for (const fail of [
    () => {
      throw new Error("sync")
    },
    () => Promise.reject(new Error("async")),
  ]) {
    const handler = createAppHandler({
      ...OPTIONS(),
      ...root({
        middleware: [
          defineMiddleware(({ next }) => {
            void next()
            return new Response("own")
          }),
          defineMiddleware(fail),
        ],
      }),
    })
    expect(await (await handler.fetch(get("/api/item"))).text()).toBe("own")
    await Bun.sleep(0)
  }
})
