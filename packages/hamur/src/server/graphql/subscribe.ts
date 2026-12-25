import { isHamurError } from "../../app/error.ts"
import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2383 } from "../../shared/diagnostics/texts/server.ts"
import { reportError, useLogger, type HamurEvent } from "../event.ts"
import { clearMemo } from "../memo.ts"
import { toResponse } from "../handler.ts"
import { openEventStream } from "../stream.ts"
import { formatError, GraphQLError } from "./errors.ts"
import {
  coerceArguments,
  execute,
  locate,
  prepare,
  resolveInfo,
  type ExecuteArgs,
  type ExecutionResult,
  type Path,
} from "./execute.ts"
import type { FieldResolver, SubscriptionLoader } from "./resolvers.ts"

/** A request error of 6.2.3.1: `errors` and no `data`. */
export interface RequestErrorResult {
  errors: GraphQLError[]
}

const isAsyncIterable = (value: unknown): value is AsyncIterable<unknown> =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as { [Symbol.asyncIterator]?: unknown })[Symbol.asyncIterator] === "function"

const isResult = (
  value: AsyncIterable<unknown> | AsyncIterableIterator<ExecutionResult> | RequestErrorResult,
): value is RequestErrorResult => !isAsyncIterable(value)

function received(value: unknown): string {
  if (typeof value === "string") return JSON.stringify(value)
  if (typeof value !== "object" || value === null) return String(value)
  try {
    return JSON.stringify(value)
  } catch {
    return Object.prototype.toString.call(value)
  }
}

/** 6.2.3.1 CreateSourceEventStream: the event stream of the root field's `subscribe`, or a request error. */
export async function createSourceEventStream(args: ExecuteArgs): Promise<AsyncIterable<unknown> | RequestErrorResult> {
  const { run, groups } = prepare(args)
  const group = groups[0]
  if (!group) throw new Error("A subscription operation selects no root field.")
  const info = group.info
  const path: Path = { prev: undefined, key: group.key }
  try {
    if (info.argumentError !== undefined) throw info.argumentError
    const values = info.dynamicArguments
      ? coerceArguments(run.types, info.def!, info.argumentNodes, run.variables)
      : info.staticArguments
    const subscribe = run.resolvers.subscribers?.get(info.coordinate)
    if (!subscribe) throw new DiagnosticError(HAMUR_E2383, { coordinate: info.coordinate })
    const stream = await subscribe(args.rootValue, values, run.context, resolveInfo(run, info, path))
    if (stream instanceof Error) throw stream
    if (!isAsyncIterable(stream))
      throw new GraphQLError(`Subscription field must return Async Iterable. Received: ${received(stream)}.`)
    return stream
  } catch (thrown) {
    return { errors: [locate(thrown, group.nodes, path, info.coordinate)] }
  }
}

/** A subscription root field is `{ subscribe, resolve? }`; without `resolve` the event's own field is read. */
export const loadSubscriber: SubscriptionLoader = (loaded, coordinate, value, file, problems) => {
  const { subscribe, resolve } = (typeof value === "object" && value !== null ? value : {}) as {
    subscribe?: unknown
    resolve?: unknown
  }
  if (typeof subscribe !== "function" || (resolve !== undefined && typeof resolve !== "function")) {
    problems.push(`${file}: "${coordinate}" is a subscription field; define it as { subscribe, resolve? }`)
    return undefined
  }
  ;(loaded.subscribers ??= new Map()).set(coordinate, subscribe as FieldResolver)
  const field = coordinate.slice(coordinate.indexOf(".") + 1)
  return (
    (resolve as FieldResolver | undefined) ?? ((event: Record<string, unknown> | null | undefined) => event?.[field])
  )
}

const DONE: IteratorReturnResult<undefined> = { done: true, value: undefined }

/**
 * 6.2.3.2 MapSourceToResponseEvent: one execution result per source event. An error of the source rejects `next()`;
 * an error of the execution cancels the source first. `return()` settles a waiting `next()` with done at once and calls
 * the source's `return()` without waiting for it: an async generator queues that call behind its pending `next()`.
 */
export function mapSourceToResponseEvent(
  source: AsyncIterable<unknown>,
  executeEvent: (event: unknown) => Promise<ExecutionResult>,
): AsyncIterableIterator<ExecutionResult, undefined> {
  const iterator = source[Symbol.asyncIterator]()
  let closed = false
  let wake!: (done: typeof DONE) => void
  const closing = new Promise<typeof DONE>((resolve) => (wake = resolve))
  const cancel = () => {
    if (closed) return
    closed = true
    wake(DONE)
    try {
      iterator.return?.()?.then(undefined, () => {})
    } catch {}
  }
  return {
    [Symbol.asyncIterator]() {
      return this
    },
    async next() {
      if (closed) return DONE
      let step: IteratorResult<unknown>
      try {
        const pending = iterator.next()
        pending.then(undefined, () => {})
        step = await Promise.race([pending, closing])
      } catch (thrown) {
        if (closed) return DONE
        cancel()
        throw thrown
      }
      if (closed) return DONE
      if (step.done) {
        closed = true
        return DONE
      }
      try {
        return { done: false, value: await executeEvent(step.value) }
      } catch (thrown) {
        cancel()
        throw thrown
      }
    },
    async return() {
      cancel()
      return DONE
    },
  }
}

/** 6.2.3 Subscribe: the response stream, or the request error of CreateSourceEventStream. */
export async function subscribe(
  args: ExecuteArgs,
): Promise<AsyncIterableIterator<ExecutionResult, undefined> | RequestErrorResult> {
  const source = await createSourceEventStream(args)
  if (isResult(source)) return source
  return mapSourceToResponseEvent(source, (event) => {
    const request = (args.context as Partial<ExecuteArgs["context"]> | undefined)?.event
    if (request) clearMemo(request)
    return execute({ ...args, rootValue: event })
  })
}

function streamError(thrown: unknown): GraphQLError {
  if (thrown instanceof GraphQLError) return thrown
  if (isHamurError(thrown)) {
    return new GraphQLError(thrown.message, {
      extensions: thrown.data === undefined ? { status: thrown.status } : { status: thrown.status, data: thrown.data },
      cause: thrown,
    })
  }
  const error = new GraphQLError(thrown instanceof Error ? thrown.message : String(thrown), { cause: thrown })
  error.unexpected = true
  return error
}

/** `text/event-stream` named in `Accept` with a non-zero quality; a wildcard does not count. */
export function acceptsEventStream(accept: string | null): boolean {
  if (accept === null) return false
  return accept.split(",").some((part) => {
    const [range = "", ...params] = part.trim().toLowerCase().split(";")
    if (range.trim() !== "text/event-stream") return false
    const q = params.map((param) => param.trim()).find((param) => param.startsWith("q="))
    return !q || Number(q.slice(2)) > 0
  })
}

/** The 406 message for a subscription whose request does not accept `text/event-stream`. */
export function refuse(event: HamurEvent): string | undefined {
  return acceptsEventStream(event.request.headers.get("accept"))
    ? undefined
    : "A subscription needs accept: text/event-stream"
}

export interface ServeSubscriptionOptions {
  event: HamurEvent
  args: ExecuteArgs
  maskErrors: boolean
  /** Milliseconds between `: ping` comments (`server.graphql.heartbeat`); `false` turns them off. */
  heartbeat?: number | false
  /** The server `error` hook: receives every unexpected error, as for a query. */
  onError?: (error: unknown, event: HamurEvent) => void | Promise<void>
}

/** The body of one `next` event: errors masked, unexpected ones logged and handed to `onError`. */
async function bodyOf(
  result: ExecutionResult | RequestErrorResult,
  { event, maskErrors, onError }: ServeSubscriptionOptions,
): Promise<Record<string, unknown>> {
  if (!result.errors) return { data: (result as ExecutionResult).data }
  for (const error of result.errors) {
    if (!error.unexpected) continue
    try {
      await (onError ?? ((cause, caller) => reportError(caller, cause, "graphql")))(error.cause ?? error, event)
    } catch (hookError) {
      useLogger(event).error(hookError, undefined, { phase: "hook" })
    }
  }
  const errors = result.errors.map((error) => formatError(error, { maskErrors }))
  return "data" in result ? { errors, data: result.data } : { errors }
}

/**
 * The graphql-sse "distinct connections" answer: `event: next` per execution result, `event: complete`
 * at the end. The source is pulled only while the response body wants more. A client that goes away aborts
 * `info.signal` of `subscribe` and of every event's resolvers, and calls the source's `return()`.
 */
export async function serveSubscription(options: ServeSubscriptionOptions): Promise<Response> {
  const { event } = options
  const format = (result: ExecutionResult | RequestErrorResult) => bodyOf(result, options)
  const controller = new AbortController()
  const args = { ...options.args, signal: controller.signal }
  let responses: AsyncIterableIterator<ExecutionResult, undefined> | undefined
  let gone = false
  const stop = () => {
    controller.abort()
    void responses?.return?.()
  }
  const leave = () => {
    gone = true
    stop()
  }
  const stream = openEventStream(event, leave, { heartbeat: options.heartbeat })
  const response = toResponse(stream.send(), event)
  const complete = () => {
    if (gone) return
    stream.push("", "complete")
    stream.close()
  }
  const fail = async (thrown: unknown) => {
    if (!gone) stream.push(await format({ errors: [streamError(thrown)] }), "next")
    complete()
  }
  if (event.request.signal?.aborted) {
    leave()
    stream.close()
  }

  let result: Awaited<ReturnType<typeof subscribe>>
  try {
    result = await subscribe(args)
  } catch (thrown) {
    await fail(thrown)
    return response
  }
  if (isResult(result)) {
    if (!gone) stream.push(await format(result), "next")
    complete()
    return response
  }
  responses = result
  if (gone) {
    void result.return?.()
    return response
  }

  void (async () => {
    try {
      for (;;) {
        await stream.ready()
        if (gone) break
        const step = await result.next()
        if (step.done || gone) break
        stream.push(await format(step.value), "next")
      }
      complete()
    } catch (thrown) {
      stop()
      await fail(thrown)
    }
  })()
  return response
}
