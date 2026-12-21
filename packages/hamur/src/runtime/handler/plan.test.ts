import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { rawRoutes } from "../../../../../tests/utils/route.ts"
import { rewrite } from "../../app/redirect.ts"
import type { LazyRoute } from "../../app/routes.ts"
import { defineMiddleware } from "../../app/server-function.ts"
import { middleware, notFound, pages, pipeline, serverRoutes } from "../../pipeline/index.ts"
import { STAGE_NAMES, type PipelineFetch } from "../../pipeline/stages.ts"
import { after } from "../../server/after.ts"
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
import { getRequestId } from "../../server/telemetry/request-id.ts"
import { defineHandler, type HandlerContext } from "../function.ts"
import { fromNodeHandler } from "../../server/node-handler.ts"
import type { HamurServer } from "../../server/plugin.ts"
import { setReroute } from "../../shared/reroute.ts"
import type { ServerDefinition } from "../server-root.ts"
import "../../presets/node-handler.ts"
import { createAppHandler } from "../handler.ts"
import { buildContexts } from "./contexts.ts"
import { derivedOptions, handlerOptions, type AppHandlerOptions } from "./options.ts"
import { noteFile, noteKeptByCdnAlone, noteNegotiated, noteProxied, noteShell } from "./notes.ts"
import {
  ANSWER_STEPS,
  answerHalves,
  compose,
  composeAnswer,
  composeEverything,
  MODES,
  NEXT_STAGE,
  planOf,
  run,
  STEP_ROWS,
  type Answer,
  type AnswerStep,
  type AroundStep,
  type BeforeStep,
  type MaybePromise,
  type Mode,
} from "./plan.ts"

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
  expect(ANSWER_STEPS.map(({ name }) => name)).toEqual(NAMES)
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
  const contexts = buildContexts(derivedOptions(handlerOptions({ ...OPTIONS(), ...options })))
  await (await contexts.fetch(get("/api/item"))).text()
  const planAt = (path: string, method = "GET", mode: Mode = MODES.request.first) => {
    const facts = contexts.serving.facts!
    return planOf(facts, facts.matchContext.find(path, method), method, mode)
  }
  const answerNames = new Set(ANSWER_STEPS.map(({ name }) => name))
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

  test("keeps every step of a stage where the app's own fetch runs the stages", async () => {
    const { requestSteps } = await served({
      serverRoot: [{ door: "server/index.ts", server: { fetch: pipeline(serverRoutes(), pages(), notFound()) } }],
    })
    expect(requestSteps("/api/item")).toEqual([
      "pipeline",
      ...STEP_ROWS.filter(({ group }) => (STAGE_NAMES as readonly string[]).includes(group)).map(({ name }) => name),
    ])
  })

  test("is one for an entry, a method and a mode, and one for every method the entry does not name", async () => {
    const { planAt } = await served()
    expect(planAt("/docs/b")).toBe(planAt("/docs/a"))
    expect(planAt("/docs/a", "HEAD")).not.toBe(planAt("/docs/a"))
    expect(planAt("/docs/a", "GET", MODES.request.target)).not.toBe(planAt("/docs/a"))
    expect(planAt("/docs/a", "PURGE")).toBe(planAt("/docs/a", "ANYTHING"))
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
    return { paid, pay: () => handler.fetch(get("/api/pay", { method: "POST" })) }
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

  test("a next() called in time reaches the handler", async () => {
    const { paid, pay } = paying({
      routeRules: { "/api/**": { timeout: 30 } },
      ...root({ middleware: [defineMiddleware(({ next }) => next())] }),
    })
    expect(await (await pay()).json()).toEqual({ paid: 1 })
    expect(paid.calls).toBe(1)
  })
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

  const answering = (handle: (event: HamurEvent) => { item: number }, options: Partial<AppHandlerOptions> = {}) =>
    createAppHandler({
      ...OPTIONS(),
      serverRoutes: [
        {
          name: "value",
          path: "/api/value",
          method: "GET",
          fn: { id: "0123456789abcdef", name: "value", file: "server/value.ts", export: "value", raw: false },
          handler: async () => ({
            default: defineHandler({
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

  test("has the validator a route rule set, which a conditional request is answered by", async () => {
    const handler = answering(() => ({ item: 1 }), { routeRules: { "/api/**": { headers: { etag: '"one"' } } } })
    const answer = await handler.fetch(get("/api/value", { headers: { "if-none-match": '"one"' } }))
    expect(answer.status).toBe(304)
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
