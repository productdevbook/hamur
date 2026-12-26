import type { AuthzDecisions } from "../shared/authz.ts"
import { functionInputHash } from "../shared/function-hash.ts"
import { parse } from "../shared/parse.ts"
import { stringify, type FileParts } from "../shared/stringify.ts"
import { asyncDataKey } from "./async-data.ts"
import { buildHeaders, noteBuildHeader } from "./app-update.ts"
import { mergeDecisions, noteCall, notePrincipal } from "./authz.ts"
import { dropCachedData, getBuildId, isPrerenderedData } from "./data.ts"
import { fail } from "./action.ts"
import { answeredError, createError, toHamurError } from "./error.ts"
import { refusingRewrite } from "./handler-rewrite.ts"
import { loadChunk } from "./chunk.ts"
import { logClient } from "./client-log.ts"
import {
  dropPrimedReads,
  getFunctionPage,
  hasPrimedReads,
  isPastCache,
  primedEpoch,
  primeReads,
  takePrimedRead,
} from "./function-page.ts"
import type { FormNavigation } from "./forms.ts"
import { isSkewAnswer, reloadForSkew } from "./reload.ts"
import { followHref, hrefRedirect, middlewareStep, isRedirect, madeByPage, type AnswerFlags } from "./redirect.ts"
import {
  BATCH_HEADER,
  BRAND,
  CONTEXT_HEADER,
  HEADER,
  MAX_BATCH,
  MAX_SEND_CONTEXT,
  encodeSendContext,
  type Handler,
  type HandlerInit,
  type StubOptions,
} from "./server-function.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3068 } from "../shared/diagnostics/client/HAMUR_E3068.ts"

function failedWith(response: Response, body: unknown): never {
  const source =
    typeof body === "object" && body !== null
      ? "error" in body
        ? (body as { error: unknown }).error
        : body
      : undefined
  throw toHamurError(
    typeof source === "object" && source !== null
      ? { ...source, status: response.status, ...answeredError(response.status, source) }
      : { status: response.status },
  )
}

async function failed(response: Response): Promise<never> {
  let body: unknown
  try {
    body = JSON.parse(await response.text())
  } catch {
    throw createError({ status: response.status })
  }
  return failedWith(response, body)
}

const FILENAME = /filename\*=UTF-8''([^;\s]+)/i

/** An `x-hamur-fn: file` answer as a `File` when `content-disposition` names one, else a `Blob`. */
async function fileOf(response: Response): Promise<Blob> {
  const type = response.headers.get("content-type") ?? ""
  const bytes = await response.arrayBuffer()
  const named = FILENAME.exec(response.headers.get("content-disposition") ?? "")
  if (!named) return new Blob([bytes], { type })
  let name = named[1]!
  try {
    name = decodeURIComponent(name)
  } catch {}
  return new File([bytes], name, { type })
}

/** The pending reload of a skew answer, rejecting with the signal's reason when the caller aborts. */
function abortable(pending: Promise<never>, signal: AbortSignal | undefined): Promise<never> {
  if (!signal) return pending
  if (signal.aborted) return Promise.reject(signal.reason)
  return new Promise<never>((_, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason), { once: true })
    pending.catch(reject)
  })
}

const reportNavigation = (error: unknown): void => {
  if (!isRedirect(error)) logClient("error", error)
}

/** What a call notes as it is made, for a redirect of its answer. */
interface Follow extends FormNavigation {
  /** The call may write: its method is not `GET`. */
  written: boolean
  middleware: ReturnType<typeof middlewareStep>
  navigations: number
}

const startedNavigations = (): number => getFunctionPage()?.navigations?.() ?? 0

/**
 * Follows a redirect of an answer, unless the user went elsewhere since the call was made: then a call that may have written
 * only refreshes the page. Where nothing navigates `followHref` throws the redirect, which the caller gets from the call; any
 * other failure is logged.
 */
function follow(to: string, { document, replace, external }: AnswerFlags, call: Follow): boolean {
  const { written, navigations, middleware, ...how } = call
  if (written) dropCachedData()
  if (middleware?.active) return false
  if (startedNavigations() !== navigations) {
    if (written) void getFunctionPage()?.refreshAfterNavigation?.().catch(reportNavigation)
    return true
  }
  try {
    void followHref(to, {
      ...how,
      replace: how.replace === true || replace === true,
      written,
      ...(document ? { document } : {}),
      ...(external ? { external } : {}),
    }).catch(reportNavigation)
  } catch (error) {
    reportNavigation(error)
  }
  return true
}

/** Reads the answer by its `x-hamur-fn` header. */
type RedirectHold = ((to: string) => boolean) | undefined
type StatusNote = ((status: number) => void) | undefined

interface CallInit extends HandlerInit {
  /** How the request goes by the browser's HTTP cache. */
  cache?: RequestCache
}

/** What a call's runner adds to `HandlerInit`: how a redirect of the answer navigates. */
export interface FollowInit extends HandlerInit {
  follow?: FormNavigation
}

async function answer(
  response: Response,
  signal: AbortSignal | undefined,
  hold: RedirectHold,
  call: Follow,
  epoch?: number,
  note?: StatusNote,
  sent = noteCall(),
): Promise<unknown> {
  if (response.type === "opaqueredirect") return response
  noteBuildHeader(response)
  const kind = response.headers.get(HEADER)
  if (kind === null) return failed(response)
  if (kind === "reload") {
    let body: unknown
    try {
      body = JSON.parse(await response.text())
    } catch {
      throw createError({ status: response.status })
    }
    if (isSkewAnswer(response, body)) return abortable(reloadForSkew(), signal)
    return failedWith(response, body)
  }
  if (kind === "value") {
    const body = parse(await response.text()) as {
      value: unknown
      reads?: Array<[string, unknown]>
      decisions?: AuthzDecisions
    }
    note?.(response.status)
    if (body.decisions) mergeDecisions(body.decisions, sent)
    if (body.reads && epoch !== undefined) primeReads(body.reads, epoch)
    return body.value
  }
  if (kind === "stream") return (await loadChunk(() => import("./function-stream.ts"))).events(response, signal)
  if (kind === "failure") return fail(response.status, (parse(await response.text()) as { failure: unknown }).failure)
  if (kind === "file") return fileOf(response)
  if (kind === "response") return response
  if (kind === "error") {
    const { error } = parse(await response.text()) as { error: unknown }
    throw toHamurError(error)
  }
  if (kind === "redirect") {
    const { redirect: to, ...flags } = parse(await response.text()) as { redirect: string } & AnswerFlags
    const target = hrefRedirect(to, flags)
    if (!hold?.(to)) follow(to, target, call)
    throw target
  }
  throw createError({ status: 500, message: `Unsupported server function answer "${kind}"` })
}

/** `<url>/<hash>.json` holds `stringify({ value })`; a missing file, or a host's fallback page in its place, is a 404 of the call. */
async function prerenderedAnswer(input: unknown, { signal, cache }: CallInit, options: StubOptions): Promise<unknown> {
  const missing = () =>
    createError({ status: 404, message: `No prerendered answer of ${options.label ?? options.url} for this input` })
  const response = await fetch(`${options.url}/${functionInputHash(input)}.json`, {
    ...(signal ? { signal } : {}),
    ...(cache ? { cache } : {}),
  })
  if (response.status === 404) throw missing()
  if (!response.ok) throw createError({ status: response.status })
  let body: unknown
  try {
    body = parse(await response.text())
  } catch {
    throw missing()
  }
  if (typeof body !== "object" || body === null || !("value" in body)) throw missing()
  return (body as { value: unknown }).value
}

function request(input: unknown, init: CallInit, options: StubOptions): [string, RequestInit] {
  const headers = new Headers(init.headers)
  for (const [name, value] of Object.entries(buildHeaders())) headers.set(name, value)
  const base: RequestInit = {
    headers,
    redirect: "manual",
    ...(init.signal ? { signal: init.signal } : {}),
    ...(init.cache ? { cache: init.cache } : {}),
  }
  if (options.method === "GET")
    return [
      `${options.url}?input=${encodeURIComponent(stringify(input, "input"))}${options.prerender && getBuildId() ? `&_b=${encodeURIComponent(getBuildId()!)}` : ""}`,
      { ...base, method: "GET" },
    ]
  if (input instanceof FormData) {
    headers.set("x-hamur-input", "form-data")
    return [options.url, { ...base, method: "POST", body: input }]
  }
  const parts: FileParts = { files: [] }
  const text = stringify(input, "input", parts)
  if (!parts.files.length) {
    headers.set("content-type", "application/json")
    return [options.url, { ...base, method: "POST", body: text }]
  }
  const form = new FormData()
  form.set("input", text)
  parts.files.forEach((file, index) => {
    if (file instanceof FormData) for (const [name, value] of file) form.append(`f${index}.${name}`, value)
    else form.set(`f${index}`, file)
  })
  return [options.url, { ...base, method: "POST", body: form }]
}

/** The client parts in list order, then the request with the headers and `sendContext` they added. */
export function clientChain(
  id: string,
  input: unknown,
  init: CallInit,
  options: StubOptions,
  hold: RedirectHold,
  how: FormNavigation,
  note: StatusNote,
): Promise<unknown> {
  const parts = (options.middleware ?? []).flatMap((middleware) =>
    middleware.client ? [middleware.client.bind(middleware)] : [],
  )
  const call: Follow = {
    ...how,
    middleware: middlewareStep(),
    written: options.method !== "GET",
    navigations: startedNavigations(),
  }
  const headers = new Headers(init.headers)
  let sendContext: Record<string, unknown> | undefined
  const step = async (index: number): Promise<unknown> => {
    const part = parts[index]
    if (part) {
      const given = {
        input,
        context: { ...sendContext },
        next: (more: { headers?: HeadersInit; sendContext?: Record<string, unknown> } = {}) => {
          if (more.headers) for (const [name, value] of new Headers(more.headers)) headers.set(name, value)
          if (more.sendContext) sendContext = { ...sendContext, ...more.sendContext }
          return step(index + 1)
        },
      }
      return refusingRewrite(() => part(given), options.label ?? options.url)
    }
    if (sendContext) {
      const encoded = encodeSendContext(sendContext)
      if (encoded.length > MAX_SEND_CONTEXT)
        throw new DiagnosticError(HAMUR_E3068, { handler: options.label ?? options.url, limit: MAX_SEND_CONTEXT })
      headers.set(CONTEXT_HEADER, encoded)
    }
    if (options.method === "GET" && !options.live && hasPrimedReads()) {
      init.signal?.throwIfAborted()
      const read = takePrimedRead(asyncDataKey({ id }, input))
      if (read) return read.value
    }
    if (isPrerenderedData()) {
      if (options.method === "GET") return prerenderedAnswer(input, init, options)
      throw createError({
        status: 405,
        message: `${options.label ?? options.url} is a ${options.method} handler; a static site has no server`,
      })
    }
    if (options.method !== "GET") dropPrimedReads()
    const epoch = primedEpoch()
    const sent = noteCall()
    if (options.batch) return enqueue(input, headers, init.signal, options, hold, call, note)
    const response = await fetch(...request(input, { ...init, headers }, options))
    if (options.method !== "GET") notePrincipal(response, sent)
    return answer(response, init.signal, hold, call, epoch, note, sent)
  }
  return step(0)
}

interface Queued {
  input: unknown
  signal?: AbortSignal
  hold?: (to: string) => boolean
  note?: (status: number) => void
  follow: Follow
  resolve(value: unknown): void
  reject(error: unknown): void
}

const queues = new Map<string, { headers: Headers; options: StubOptions; calls: Queued[] }>()

/** A batch function's call waits for the end of the macrotask; calls with the same URL and headers share a request. */
function enqueue(
  input: unknown,
  headers: Headers,
  signal: AbortSignal | undefined,
  options: StubOptions,
  hold: RedirectHold,
  follow: Follow,
  note: StatusNote,
): Promise<unknown> {
  signal?.throwIfAborted()
  stringify(input, "input", { files: [] })
  const key = JSON.stringify([options.url, [...headers]])
  let queue = queues.get(key)
  if (!queue) {
    queues.set(key, (queue = { headers, options, calls: [] }))
    const flushed = queue
    setTimeout(() => {
      queues.delete(key)
      for (let at = 0; at < flushed.calls.length; at += MAX_BATCH)
        void sendBatch(flushed.calls.slice(at, at + MAX_BATCH), flushed.headers, flushed.options)
    }, 0)
  }
  return new Promise((resolve, reject) =>
    queue.calls.push({
      input,
      ...(signal ? { signal } : {}),
      ...(hold ? { hold } : {}),
      ...(note ? { note } : {}),
      follow,
      resolve,
      reject,
    }),
  )
}

/** One request for up to 100 calls; a caller's abort rejects its call, and the request stops once every caller aborted. */
async function sendBatch(queued: Queued[], init: Headers, options: StubOptions): Promise<void> {
  const calls = queued.filter((call) => {
    if (!call.signal?.aborted) return true
    call.reject(call.signal.reason)
    return false
  })
  if (!calls.length) return
  const controller = new AbortController()
  let open = calls.length
  const cleanups: Array<() => void> = []
  for (const call of calls) {
    const { signal } = call
    if (!signal) continue
    const abort = () => {
      call.reject(signal.reason)
      if (--open === 0) controller.abort(signal.reason)
    }
    signal.addEventListener("abort", abort, { once: true })
    cleanups.push(() => signal.removeEventListener("abort", abort))
  }
  const headers = new Headers(init)
  headers.set(BATCH_HEADER, String(calls.length))
  const sent = noteCall()
  try {
    const response = await fetch(
      ...request(
        calls.map((call) => call.input),
        { headers, signal: controller.signal },
        { ...options, method: "POST" },
      ),
    )
    noteBuildHeader(response)
    notePrincipal(response, sent)
    if (response.headers.get(HEADER) !== "batch") {
      await answer(response, controller.signal, undefined, calls[0]!.follow, undefined, undefined, sent)
      throw createError({ status: 500, message: "Unsupported server function answer" })
    }
    const { results, decisions } = parse(await response.text()) as {
      results: Array<
        { value?: unknown; error?: unknown; redirect?: string; failure?: unknown; status?: number } & AnswerFlags
      >
      decisions?: AuthzDecisions
    }
    if (decisions) mergeDecisions(decisions, sent)
    let navigated = false
    calls.forEach((call, index) => {
      const result = results[index]
      if (call.signal?.aborted) {
        if (call.follow.written && typeof result?.redirect === "string") dropCachedData()
        return
      }
      if (!result)
        return call.reject(createError({ status: 500, message: "The batch answer has fewer results than calls" }))
      if ("error" in result) return call.reject(toHamurError(result.error))
      if (result.status !== undefined) return call.resolve(fail(result.status, result.failure))
      if (typeof result.redirect === "string") {
        if (!call.hold?.(result.redirect) && !navigated) navigated = follow(result.redirect, result, call.follow)
        return call.reject(hrefRedirect(result.redirect, result))
      }
      call.note?.(response.status)
      call.resolve(result.value)
    })
  } catch (error) {
    for (const call of calls) call.reject(error)
  } finally {
    for (const cleanup of cleanups) cleanup()
  }
}

/** `call` with the brand, id, URL, method and label of the stub it stands for. */
export function handlerOf<I, O>(call: (...args: any[]) => unknown, id: string, options: StubOptions): Handler<I, O> {
  return Object.defineProperties(call, {
    [BRAND]: { value: true },
    id: { value: id, enumerable: true },
    url: { value: options.url, enumerable: true },
    method: { value: options.method, enumerable: true },
    label: { value: options.label, enumerable: true },
  }) as unknown as Handler<I, O>
}

/** The client stub module's `__hamurFunction`: what an import of a server function file becomes in the browser. */
export function serverFunctionStub<I = unknown, O = unknown>(id: string, options: StubOptions): Handler<I, O> {
  return handlerOf<I, O>(
    async (...args: unknown[]) => {
      const [input, { follow: how, ...init }] = [args[0], (args[1] as FollowInit | undefined) ?? {}]
      const page = getFunctionPage()
      return clientChain(
        id,
        input,
        isPastCache() ? { ...init, cache: "no-cache" } : init,
        options,
        page?.redirectHold?.(init.signal),
        { ...how, replace: madeByPage() || how?.replace === true },
        page?.statusNote?.(init.signal),
      ) as Promise<O>
    },
    id,
    options,
  )
}
