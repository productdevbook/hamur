import { isFunctionMiddleware, type FunctionMiddleware, type ServerStep } from "../app/server-function.ts"
import { isRedirect, isRewrite } from "../app/redirect.ts"
import type { HamurEvent } from "../server/event.ts"
import type { ServerPlugin } from "../server/plugin.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2089 } from "../shared/diagnostics/server/HAMUR_E2089.ts"
import { HAMUR_E2112 } from "../shared/diagnostics/server/HAMUR_E2112.ts"
import { HAMUR_E2113 } from "../shared/diagnostics/server/HAMUR_E2113.ts"
import { HAMUR_E2114 } from "../shared/diagnostics/server/HAMUR_E2114.ts"
import { HAMUR_E2103 } from "../shared/diagnostics/server/HAMUR_E2103.ts"
import type { PipelineFetch } from "../pipeline/stages.ts"

/** A request step that runs only under `route`. */
export interface RoutedMiddleware {
  route: string
  handler: FunctionMiddleware<any, any>
}

/** What `export default defineServer(…)` of `server/index.ts` composes. */
export interface ServerDefinition {
  plugins?: readonly ServerPlugin[]
  middleware?: readonly (FunctionMiddleware<any, any> | RoutedMiddleware)[]
  handlerMiddleware?: readonly FunctionMiddleware<any, any>[]
  /** Imported names `.output/server/index.mjs` re-exports, such as Durable Object classes on cloudflare; read by the build only. */
  exports?: Record<string, unknown>
  /** The pipeline function the preset wraps instead of the default pipeline, usually `pipeline(...)` of `hamur/pipeline`. */
  fetch?: PipelineFetch
  /** The error handler, from `defineErrorHandler`. */
  error?: ErrorHandler
  /** The render handler, from `defineRenderHandler`. */
  render?: RenderHandler
}

/** What an error answer is made of; `undefined` passes the error on, `next(error?)` is the next handler's answer. */
export type ErrorHandler = (
  error: unknown,
  event: HamurEvent,
  ctx: { masked: { status: number; message: string }; next(error?: unknown): Promise<Response> },
) => Response | undefined | Promise<Response | undefined>

/** What wraps a page answer; `render()` is the next handler's answer, Hamur's page last. */
export type RenderHandler = (event: HamurEvent, ctx: { render(): Promise<Response> }) => Response | Promise<Response>

export function defineErrorHandler(handler: ErrorHandler): ErrorHandler {
  return handler
}

export function defineRenderHandler(handler: RenderHandler): RenderHandler {
  return handler
}

/** One door's `defineServer`, as `#hamur/server-root` lists it. */
export interface ServerRootEntry {
  door: string
  /** Which door it is; an entry without one is ordered like the app's. */
  kind?: "app" | "layer" | "module"
  server: ServerDefinition
}

const isRouted = (entry: unknown): entry is RoutedMiddleware =>
  typeof entry === "object" && entry !== null && !isFunctionMiddleware(entry) && "handler" in entry

const kindOf = (value: unknown) => (value === null ? "null" : typeof value)

/** The composition root. `door` is the file as messages name it; the build passes it. */
export function defineServer(definition: ServerDefinition, door = "server/index.ts"): ServerDefinition {
  for (const [index, plugin] of (definition.plugins ?? []).entries()) {
    if (typeof plugin !== "function") throw new DiagnosticError(HAMUR_E2112, { index, file: door, type: typeof plugin })
  }
  for (const [index, entry] of (definition.middleware ?? []).entries()) {
    const middleware = isRouted(entry) ? entry.handler : entry
    if (!isFunctionMiddleware(middleware))
      throw new DiagnosticError(HAMUR_E2089, {
        entry: `middleware[${index}]`,
        owner: door,
        expected: "defineMiddleware(…) or { route, handler }",
      })
    if (middleware.client) throw new DiagnosticError(HAMUR_E2113, { file: door, index })
  }
  for (const [index, entry] of (definition.handlerMiddleware ?? []).entries()) {
    if (!isFunctionMiddleware(entry))
      throw new DiagnosticError(HAMUR_E2089, {
        entry: `handlerMiddleware[${index}]`,
        owner: door,
        expected: "defineMiddleware(…)",
      })
  }
  if (definition.error !== undefined && typeof definition.error !== "function")
    throw new DiagnosticError(HAMUR_E2114, {
      option: "error",
      file: door,
      expected: "a function from defineErrorHandler",
      type: kindOf(definition.error),
    })
  if (definition.render !== undefined && typeof definition.render !== "function")
    throw new DiagnosticError(HAMUR_E2114, {
      option: "render",
      file: door,
      expected: "a function from defineRenderHandler",
      type: kindOf(definition.render),
    })
  if (definition.fetch !== undefined && typeof definition.fetch !== "function")
    throw new DiagnosticError(HAMUR_E2114, {
      option: "fetch",
      file: door,
      expected: "a function of (request, ctx) such as pipeline(…)",
      type: definition.fetch === null ? "null" : typeof definition.fetch,
    })
  return definition
}

/** One door's handler in a chain. */
export interface AnswerLink<H> {
  door: string
  handler: H
}

/** The app's handler first, then each layer's by priority, then each module's in install order: `#hamur/server-root` lists modules, layers low to high, then the app. */
function chainOf<K extends "error" | "render">(
  roots: readonly ServerRootEntry[],
  key: K,
): AnswerLink<NonNullable<ServerDefinition[K]>>[] {
  const ordered = [
    ...roots.filter(({ kind }) => kind !== "module").reverse(),
    ...roots.filter(({ kind }) => kind === "module"),
  ]
  return ordered.flatMap(({ door, server }) => {
    const handler = server[key]
    return handler ? [{ door, handler: handler as NonNullable<ServerDefinition[K]> }] : []
  })
}

export const errorChain = (roots: readonly ServerRootEntry[]) => chainOf(roots, "error")
export const renderChain = (roots: readonly ServerRootEntry[]) => chainOf(roots, "render")

export interface ErrorChainRun {
  links: readonly AnswerLink<ErrorHandler>[]
  /** Hamur's own answer for an error; it never rejects. */
  last(error: unknown): Promise<Response>
  /** The masked error. */
  mask(error: unknown): { status: number; message: string }
  /** Logs what a handler threw or wrongly returned, once, with phase `"hook"`. */
  fault(error: unknown): Promise<void>
}

/** A promise nobody may await: its rejection is read where it matters, never left unhandled. */
function quiet<T>(promise: Promise<T>): Promise<T> {
  promise.catch(() => {})
  return promise
}

const refused = (message: string) => quiet(Promise.reject(new Error(message)))

/** The inner answer a handler did not return: its body is never read, so its render stops. */
function discard(inner: Promise<Response> | undefined, kept: Response | undefined): void {
  void inner?.then(
    (response) => {
      if (
        response !== kept &&
        response.body &&
        response.body !== kept?.body &&
        !response.bodyUsed &&
        !response.body.locked
      )
        void response.body.cancel().catch(() => {})
    },
    () => {},
  )
}

/** The error handlers around Hamur's own answer; a handler that throws or returns another value gives the next one's answer. */
export function runErrorChain(
  raw: unknown,
  event: HamurEvent,
  { links, last, mask, fault }: ErrorChainRun,
): Promise<Response> {
  const from = async (index: number, error: unknown): Promise<Response> => {
    const link = links[index]
    if (!link) return last(error)
    let passed: Promise<Response> | undefined
    const next = (given?: unknown) => {
      if (passed) return refused("next() was called twice")
      return (passed = quiet(from(index + 1, given === undefined ? error : given)))
    }
    let value: unknown
    try {
      value = await link.handler(error, event, { masked: mask(error), next })
    } catch (thrown) {
      await fault(thrown)
      return passed ?? from(index + 1, error)
    }
    if (value instanceof Response) {
      discard(passed, value)
      return value
    }
    if (value !== undefined)
      await fault(
        new TypeError(`the error handler of ${link.door} returned ${kindOf(value)}; return a Response or undefined`),
      )
    return passed ?? from(index + 1, error)
  }
  return from(0, raw)
}

export interface RenderChainRun {
  links: readonly AnswerLink<RenderHandler>[]
  /** Hamur's page answer. */
  last(): Promise<Response>
  /** Logs what a handler threw or wrongly returned, once, with phase `"hook"`. */
  fault(error: unknown): Promise<void>
  /** Reports the page's error that a handler caught and answered around. */
  hidden(error: unknown): Promise<void>
  /** A throw that steers the request (a rewrite, a fall-through) and leaves the chain whatever the handler does. */
  steers(error: unknown): boolean
  /** The handler's own answer with the internal marks of the page answer it replaces. */
  carry(page: Response, answer: Response): Response
}

/** The render handlers around Hamur's page answer. What the page itself throws leaves the chain as the page's error. */
export function runRenderChain(
  event: HamurEvent,
  { links, last, fault, hidden, steers, carry }: RenderChainRun,
): Promise<Response> {
  const from = async (index: number): Promise<Response> => {
    const link = links[index]
    if (!link) return last()
    let called: Promise<Response> | undefined
    const render = () => {
      if (called) return refused("render() was called twice")
      return (called = quiet(from(index + 1)))
    }
    const settled = async (): Promise<{ response: Response } | { error: unknown } | undefined> =>
      called
        ? called.then(
            (response) => ({ response }),
            (error: unknown) => ({ error }),
          )
        : undefined
    let value: unknown
    try {
      value = await link.handler(event, { render })
    } catch (thrown) {
      const answer = await settled()
      if (answer && "error" in answer) {
        if (thrown !== answer.error && !steers(thrown)) await fault(thrown)
        throw answer.error
      }
      if (steers(thrown)) throw thrown
      await fault(thrown)
      return answer ? answer.response : from(index + 1)
    }
    const answer = await settled()
    const failure = answer && "error" in answer ? answer : undefined
    const page = answer && "response" in answer ? answer.response : undefined
    if (failure && steers(failure.error)) {
      if (value instanceof Response) await value.body?.cancel().catch(() => {})
      throw failure.error
    }
    if (value instanceof Response) {
      if (failure) {
        await hidden(failure.error)
        return value
      }
      if (!page || value === page) return value
      discard(called, value)
      return carry(page, value)
    }
    await fault(new TypeError(`the render handler of ${link.door} returned ${kindOf(value)}; return a Response`))
    if (failure) throw failure.error
    return page ?? from(index + 1)
  }
  return from(0)
}

export interface RequestStep {
  name: string
  route?: string
  server?: ServerStep<any, any>
}

/** The `middleware` lists in the order `#hamur/server-root` gives the doors. */
export function requestSteps(roots: readonly ServerRootEntry[]): RequestStep[] {
  return roots.flatMap(({ door, server }) =>
    (server.middleware ?? []).map((entry, index) => {
      const name = `${door} (middleware[${index}])`
      return isRouted(entry)
        ? { name, route: entry.route, server: entry.handler.server?.bind(entry.handler) }
        : { name, server: entry.server?.bind(entry) }
    }),
  )
}

/** `context` is `event.context`, so `next({ context })` sets its keys; a `__proto__` key stays an own property. */
function setContext(event: HamurEvent, context: Record<string, unknown>): void {
  for (const key of Object.keys(context))
    // The setter keeps a write of an access token's call in that call
    if (Object.getOwnPropertyDescriptor(event.context, key)?.set) event.context[key] = context[key]
    else
      Object.defineProperty(event.context, key, {
        value: context[key],
        writable: true,
        enumerable: true,
        configurable: true,
      })
}

export interface RequestList {
  steps: readonly RequestStep[]
  /** Whether a step's `route` matches the request. */
  applies(step: RequestStep): boolean
  /** The steps a target pass skips, those this request already entered; each step run is added. */
  entered?: Set<object>
  /** What runs after the list: the router, then the page. */
  rest(): Promise<Response>
  /** The answer for a value a step returned or a redirect or rewrite it threw. */
  answer(value: unknown): Response | Promise<Response>
  /** `response` with the headers a step set after `next`, those not in `before`. */
  after(response: Response, before: ReadonlyArray<[string, string]>): Response
  /** Wraps a step's run, for its span. */
  run<T>(step: RequestStep, work: () => T | Promise<T>): Promise<T>
}

/** The steps that match, each around the rest, in the order written. */
export function runRequestList(
  event: HamurEvent,
  { steps, applies, entered, rest, answer, after, run }: RequestList,
): Promise<Response> {
  const from = async (start: number): Promise<Response> => {
    let index = start
    for (; index < steps.length; index++) {
      const step = steps[index]!
      if (!entered?.has(step) && applies(step) && step.server) break
    }
    if (index === steps.length) return rest()
    const step = steps[index]!
    entered?.add(step)
    let called: Promise<Response> | undefined
    let passed: Response | undefined
    let before: Array<[string, string]> = []
    const next = (more: { context?: Record<string, unknown> } = {}) => {
      if (called) throw new DiagnosticError(HAMUR_E2103, {})
      if (more.context) setContext(event, more.context)
      return (called = from(index + 1).then((response) => {
        before = [...event.response.headers]
        return (passed = response)
      }))
    }
    const instead = async (value: unknown): Promise<Response> => {
      let kept: Response | undefined
      try {
        return (kept = await answer(value))
      } finally {
        discard(called, kept)
      }
    }
    let value: unknown
    try {
      value = await run(step, () => step.server!({ event, input: undefined, context: event.context, next }))
    } catch (error) {
      if (isRedirect(error) || isRewrite(error)) return instead(error)
      discard(called, undefined)
      throw error
    }
    if (value !== undefined && value !== passed) return instead(value)
    return called ? after(await called, before) : from(index + 1)
  }
  return from(0)
}
