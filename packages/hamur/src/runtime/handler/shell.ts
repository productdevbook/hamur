import type { AppContext } from "../../app/app.ts"
import type { HamurError } from "../../app/error.ts"
import type { BaseLoaderContext, LoaderRoute, runLoaders, RunLoadersOptions } from "../../app/loader.ts"
import type { LazyRoute, TableMatch } from "../../app/routes.ts"
import type { HamurEvent } from "../../server/event.ts"
import type { DeferredValues } from "../deferred.ts"
import type { Manifest } from "../../build/context.ts"
import type { ServerComponentModule } from "../server-components.ts"
import { createError } from "../../app/error.ts"
import { sealResponse } from "../../app/response.ts"
import { slotInput, slotLoads } from "../../app/routes.ts"
import { requestNonce } from "../../server/csp.ts"
import { markStreamBody } from "../../server/telemetry/trace.ts"
import { deferredEntries, settledOf } from "../../shared/deferred.ts"
import { escapeHtml } from "../../shared/escape.ts"
import { HAMUR_E3069 } from "../../shared/diagnostics/client/HAMUR_E3069.ts"
import { fill } from "../../shared/diagnostics/row.ts"
import { formatPath } from "../../shared/serialize.ts"
import { shellKey, type Shell, type ShellHole, type ShellTable } from "../../shared/shells.ts"
import { stripBase } from "../../shared/url.ts"
import { settleWithin } from "../deferred.ts"
import { sealedServerIslandProps, type ServerIslandTable } from "../server-islands.ts"
import { serverIslandHole } from "../shells.ts"

const encoder = new TextEncoder()

/** What the shell step reads; it adds the request to `shellAnswers` and `sent`. */
export interface ShellContext {
  shells: ShellTable
  baseURL: string
  baseMoved: boolean
  streamTimeout: number
  dev: boolean
  buildId: Promise<string>
  serverIslands: ServerIslandTable
  serverStyles: Manifest["serverStyles"]
  /** The answers that are a stored shell; their `cache-control` is `private, no-store` whatever a rule set. */
  shellAnswers: WeakSet<HamurEvent>
  sent: WeakSet<HamurEvent>
  ignoredWrite: (url: URL) => (message: string) => void
  maskRendered: (event: HamurEvent) => (raw: unknown) => HamurError
  resolveScripts: (
    event: HamurEvent,
    app: AppContext | undefined,
    nonce: string | undefined,
    deferred: DeferredValues,
    pending: number[],
  ) => () => Promise<string | undefined>
  loaderChain: (chain: LazyRoute[], layout: string | undefined) => LoaderRoute[]
  loadersOf: (
    event: HamurEvent,
    chain: LoaderRoute[],
    ctx: BaseLoaderContext,
    extra?: Pick<RunLoadersOptions, "shared">,
  ) => ReturnType<typeof runLoaders>
  sharedContext: (app: AppContext, event: HamurEvent) => NonNullable<RunLoadersOptions["shared"]>
  renderIsolated: (
    event: HamurEvent,
    id: string,
    module: ServerComponentModule,
    props: Record<string, unknown>,
  ) => Promise<{ html: string }>
}

/** Reads every one of `sources` at once and gives each text as it comes, `undefined` once every source ended. */
export function inSettleOrder(sources: Array<() => Promise<string | undefined>>): () => Promise<string | undefined> {
  const waiting = new Map<number, Promise<{ index: number; text: string | undefined }>>()
  const live = new Set(sources.keys())
  return async () => {
    while (live.size) {
      for (const index of live) {
        if (waiting.has(index)) continue
        const read = sources[index]!().then((text) => ({ index, text }))
        read.catch(() => {})
        waiting.set(index, read)
      }
      const { index, text } = await Promise.race(waiting.values())
      waiting.delete(index)
      if (text !== undefined) return text
      live.delete(index)
    }
    return undefined
  }
}

/** The shell the build stored for the path of `url`. */
export function storedShell({ shells, baseURL, baseMoved }: ShellContext, url: URL): Shell | undefined {
  if (baseMoved) return undefined
  const path = stripBase(url.pathname, baseURL)
  const key = path === undefined ? undefined : shellKey(path)
  return key !== undefined && Object.hasOwn(shells, key) ? shells[key] : undefined
}

/**
 * The answer of a path whose shell the build stored, once server and route middleware ran: the shell at once, then, as
 * each settles, the resolve script of a deferred hole from this request's loads and the HTML of a server island rendered for
 * this request, then the close. Nothing else the loads give is sent: the shell outside its holes is the build's, and its status
 * and headers are those middleware left, but for `cache-control`: the answer holds the visitor's holes, so it is always
 * `private, no-store`, whatever middleware or a rule set.
 */
export function shellStep(
  context: ShellContext,
  event: HamurEvent,
  url: URL,
  shell: Shell,
  match: TableMatch,
  chain: LazyRoute[],
  layout: string | undefined,
  ctx: BaseLoaderContext,
  app: AppContext,
): Response {
  const { shellAnswers, sent, ignoredWrite, maskRendered, resolveScripts, streamTimeout } = context
  const headers = new Headers(event.response.headers)
  headers.set("content-type", "text/html; charset=utf-8")
  headers.set("cache-control", "private, no-store")
  shellAnswers.add(event)
  const init = {
    status: event.response.status,
    ...(event.response.statusText ? { statusText: event.response.statusText } : {}),
    headers,
  }
  sent.add(event)
  sealResponse(app, ignoredWrite(url))
  if (event.method === "HEAD") return new Response(null, init)
  const nonce = requestNonce(event)
  const deferredHoles = shell.holes.filter(
    (hole): hole is Extract<ShellHole, { kind: "deferred" }> => hole.kind === "deferred",
  )
  const islandHoles = shell.holes.filter(
    (hole): hole is Extract<ShellHole, { kind: "server-island" }> => hole.kind === "server-island",
  )
  const stops: Array<() => void> = []
  let halted = false
  const stop = () => {
    halted = true
    for (const halt of stops) halt()
  }
  const sources: Array<() => Promise<string | undefined>> = []
  if (deferredHoles.length) {
    const resolves = holeValues(context, event, url, match, chain, layout, ctx, app).then(
      ({ values, errors, failure }) => {
        const entries = deferredEntries(values)
        const size = Math.max(...deferredHoles.map((hole) => hole.id)) + 1
        const raws: Promise<unknown>[] = Array.from({ length: size }, () => Promise.resolve(undefined))
        const roots: string[] = Array.from({ length: size }, () => "payload.data")
        for (const hole of deferredHoles) {
          const found = entries.find((entry) => entry.route === hole.route && entry.key === hole.key)
          const plain = found ? undefined : plainHoleValue(values, hole)
          raws[hole.id] =
            found?.promise ??
            (plain
              ? Promise.resolve(plain.value)
              : Promise.reject(
                  errors.get(hole.route) ??
                    failure ??
                    createError({
                      status: 500,
                      message: `The load of ${hole.route} gave no deferred value${hole.key === undefined ? "" : ` ${hole.key}`} for its shell`,
                    }),
                ))
          roots[hole.id] = formatPath("payload.data", hole.key === undefined ? [hole.route] : [hole.route, hole.key])
        }
        const settling = settleWithin(raws, {
          timeout: streamTimeout,
          mask: maskRendered(event),
          signal: event.request.signal,
        })
        stops.push(settling.stop)
        if (halted) settling.stop()
        return resolveScripts(
          event,
          app,
          nonce,
          { ...settling, ids: new Map(), roots },
          deferredHoles.map((hole) => hole.id),
        )
      },
    )
    let read: (() => Promise<string | undefined>) | undefined
    sources.push(async () => (read ??= await resolves)())
  }
  if (islandHoles.length) {
    let previous: Promise<unknown> = Promise.resolve()
    const renders = islandHoles.map((hole) => {
      const html = previous.then(() => islandHoleHtml(context, event, hole))
      previous = html.catch(() => {})
      return html
    })
    const islands = settleWithin(renders, {
      timeout: streamTimeout,
      mask: maskRendered(event),
      signal: event.request.signal,
    })
    stops.push(islands.stop)
    const next = islands.settling(islandHoles.map((_, index) => index))
    sources.push(async () => {
      for (let index = await next(); index !== undefined; index = await next()) {
        const settled = settledOf(islands.promises[index]!)
        if (settled?.status === "fulfilled")
          return serverIslandHole(islandHoles[index]!.name, islandHoles[index]!.uid, settled.value as string)
      }
      return undefined
    })
  }
  const read =
    sources.length === 0 ? async () => undefined : sources.length === 1 ? sources[0]! : inSettleOrder(sources)
  let closed = false
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(shell.html))
    },
    async pull(controller) {
      if (closed) return
      let text: string | undefined
      try {
        text = await read()
      } catch (error) {
        stop()
        throw error
      }
      if (closed) return
      if (text !== undefined) return controller.enqueue(encoder.encode(text))
      closed = true
      stop()
      controller.enqueue(encoder.encode(shell.end))
      controller.close()
    },
    cancel() {
      closed = true
      stop()
    },
  })
  return markStreamBody(new Response(body, init))
}

/** The value a load gave this request where the build saw a promise, which the hole takes as settled. */
function plainHoleValue(
  values: Record<string, unknown>,
  hole: { route: string; key?: string },
): { value: unknown } | undefined {
  if (!Object.hasOwn(values, hole.route)) return undefined
  const data = values[hole.route]
  if (hole.key === undefined) return { value: data }
  return typeof data === "object" && data !== null && Object.hasOwn(data, hole.key)
    ? { value: (data as Record<string, unknown>)[hole.key] }
    : undefined
}

/** This request's data of the chain's and the slots' loads, the error of each route whose load failed, and what stopped the run when it threw. */
async function holeValues(
  { loadersOf, loaderChain, sharedContext }: ShellContext,
  event: HamurEvent,
  url: URL,
  match: TableMatch,
  chain: LazyRoute[],
  layout: string | undefined,
  ctx: BaseLoaderContext,
  app: AppContext,
): Promise<{ values: Record<string, unknown>; errors: Map<string, unknown>; failure?: unknown }> {
  const values: Record<string, unknown> = {}
  const errors = new Map<string, unknown>()
  const shared = { shared: sharedContext(app, event) }
  try {
    const runs = await Promise.all([
      loadersOf(event, loaderChain(chain, layout), ctx, shared),
      ...slotLoads(match).map(async (slot) =>
        loadersOf(
          event,
          loaderChain(slot.match.chain, undefined),
          { ...ctx, ...(await slotInput(url, slot.match)) },
          shared,
        ),
      ),
    ])
    for (const outcome of runs.flat()) {
      if (outcome.type === "data") values[outcome.name] = outcome.data
      else if (outcome.type === "error") errors.set(outcome.name, outcome.error)
    }
    return { values, errors }
  } catch (failure) {
    return { values, errors, failure }
  }
}

/** The HTML of a shell's server island for this request, from the props the build sealed; it renders as the island endpoint renders it. */
async function islandHoleHtml(
  { serverIslands, serverStyles, buildId, dev, renderIsolated }: ShellContext,
  event: HamurEvent,
  hole: { name: string; p?: string },
): Promise<string> {
  const load = serverIslands.get(hole.name)
  if (!load)
    throw createError({ status: 404, message: fill(HAMUR_E3069.code, HAMUR_E3069.message, { name: hole.name }) })
  const module = await load()
  const props = await sealedServerIslandProps(hole.name, module, await buildId, hole.p, dev)
  const { html } = await renderIsolated(event, `island:${hole.name}`, module, props)
  const links = (serverStyles?.islands[hole.name] ?? []).map(
    (href) => `<link rel="stylesheet" href="${escapeHtml(href)}">`,
  )
  return `${links.join("")}${html}`
}
