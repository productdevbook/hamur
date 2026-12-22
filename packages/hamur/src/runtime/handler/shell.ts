import type { AppContext } from "../../app/app.ts"
import type { HamurError } from "../../app/error.ts"
import type { BaseLoaderContext, LoaderRoute, runLoaders, RunLoadersOptions } from "../../app/loader.ts"
import type { LayoutMap, LazyRoute, TableMatch } from "../../app/routes.ts"
import type { HamurEvent } from "../../server/event.ts"
import type { DeferredValues } from "../deferred.ts"
import type { Manifest } from "../../build/context.ts"
import type { ServerComponentModule } from "../server-components.ts"
import { createError } from "../../app/error.ts"
import { sealResponse } from "../../app/response.ts"
import { readPlace } from "../../app/read-place.ts"
import { slotInput, slotLoads } from "../../app/routes.ts"
import { requestNonce } from "../../server/csp.ts"
import { markStreamBody } from "../../server/telemetry/trace.ts"
import { deferredEntries, settledOf } from "../../shared/deferred.ts"
import { escapeHtml } from "../../shared/escape.ts"
import { HAMUR_E3069 } from "../../shared/diagnostics/client/HAMUR_E3069.ts"
import { fill } from "../../shared/diagnostics/row.ts"
import type { ReadPlace } from "../../shared/page-reads.ts"
import { formatPath } from "../../shared/serialize.ts"
import { shellKey, type Shell, type ShellHole, type ShellTable } from "../../shared/shells.ts"
import { stripBase } from "../../shared/url.ts"
import { settleWithin } from "../deferred.ts"
import { sealedServerIslandProps, type ServerIslandTable } from "../server-islands.ts"
import { serverIslandHole } from "../shells.ts"
import { notesOf } from "./notes.ts"
import { pickReads, type ReadOutcome, type ReadOwner, readOwners, type ReadRuns } from "./reads.ts"

const encoder = new TextEncoder()

type DeferredHole = Extract<ShellHole, { kind: "deferred" }>

/** What the shell step reads. */
export interface ShellContext {
  shells: ShellTable
  baseURL: string
  baseMoved: boolean
  streamTimeout: number
  dev: boolean
  buildId: Promise<string>
  serverIslands: ServerIslandTable
  serverStyles: Manifest["serverStyles"]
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
  layouts: LayoutMap
  readsOf: (
    event: HamurEvent,
    owners: ReadOwner[],
    place: ReadPlace & { path: string; lost?: boolean },
    runs: ReadRuns,
  ) => Promise<ReadOutcome[]>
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
 * each settles, the resolve script of a deferred hole from this request's loads or its lazy reads and the HTML of a server
 * island rendered for this request, then the close. The loads run when one of them fills a hole, and of the reads only the lazy
 * ones, so a holding read stays the build's. Nothing else they give is sent: the shell outside its holes is the build's, and its
 * status and headers are those middleware left, but for `cache-control`: the answer holds the visitor's holes, so it is always
 * `private, no-store`, whatever middleware, a rule or a read set.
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
  const { ignoredWrite, maskRendered, resolveScripts, streamTimeout } = context
  const headers = new Headers(event.response.headers)
  headers.set("content-type", "text/html; charset=utf-8")
  headers.set("cache-control", "private, no-store")
  const init = {
    status: event.response.status,
    ...(event.response.statusText ? { statusText: event.response.statusText } : {}),
    headers,
  }
  notesOf(event).sent = true
  sealResponse(app, ignoredWrite(url))
  if (event.method === "HEAD") return new Response(null, init)
  const nonce = requestNonce(event)
  const deferredHoles = shell.holes.filter((hole): hole is DeferredHole => hole.kind === "deferred")
  const loadHoles = deferredHoles.filter((hole) => !hole.read)
  const readHoles = deferredHoles.filter((hole) => hole.read)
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
  const holesFrom = (holes: DeferredHole[], rawOf: (hole: DeferredHole) => Promise<unknown>) => {
    const size = Math.max(...holes.map((hole) => hole.id)) + 1
    const raws: Promise<unknown>[] = Array.from({ length: size }, () => Promise.resolve(undefined))
    const roots: string[] = Array.from({ length: size }, () => "payload.data")
    for (const hole of holes) {
      raws[hole.id] = rawOf(hole)
      roots[hole.id] = formatPath(
        hole.read ? "payload.reads" : "payload.data",
        hole.key === undefined ? [hole.route] : [hole.route, hole.key],
      )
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
      holes.map((hole) => hole.id),
    )
  }
  if (loadHoles.length) {
    const resolves = holeValues(context, event, url, match, chain, layout, ctx, app).then(
      ({ values, errors, failure }) => {
        const entries = deferredEntries(values)
        return holesFrom(loadHoles, (hole) => {
          const found = entries.find((entry) => entry.route === hole.route && entry.key === hole.key)
          if (found) return found.promise
          const plain = plainHoleValue(values, hole)
          if (plain) return Promise.resolve(plain.value)
          return Promise.reject(
            errors.get(hole.route) ??
              failure ??
              createError({
                status: 500,
                message: `The load of ${hole.route} gave no deferred value${hole.key === undefined ? "" : ` ${hole.key}`} for its shell`,
              }),
          )
        })
      },
    )
    let read: (() => Promise<string | undefined>) | undefined
    sources.push(async () => (read ??= await resolves)())
  }
  if (readHoles.length)
    sources.push(holesFrom(readHoles, lazyValues(context, event, url, match, chain, ctx, readHoles)))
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

/** Runs the lazy reads that fill `holes`, and no other read, for this request: the value of each by its hole. */
function lazyValues(
  { layouts, readsOf }: ShellContext,
  event: HamurEvent,
  url: URL,
  match: TableMatch,
  chain: LazyRoute[],
  { route }: BaseLoaderContext,
  holes: DeferredHole[],
): (hole: DeferredHole) => Promise<unknown> {
  const runs: ReadRuns = new Map()
  const values = new Map<string, Promise<ReadOutcome | undefined>>()
  const run = (owners: ReadOwner[], page: TableMatch, input: () => ReturnType<typeof slotInput> | undefined) => {
    const filling = pickReads(owners, ({ name: owner }, name) =>
      holes.some((hole) => hole.route === owner && hole.key === name),
    ).filter(({ readHandlers }) => Object.keys(readHandlers).length > 0)
    if (!filling.length) return
    const reading = async () =>
      readsOf(event, filling, { ...readPlace(page, (await input()) ?? route), path: route.path }, runs)
    const outcomes = reading()
    for (const { name } of filling)
      values.set(
        name,
        outcomes.then((found) => found.find((outcome) => outcome.name === name)),
      )
  }
  // The shell shows the layout of the build, whatever layout the middleware of this request sets.
  const layout = holes.find(({ route: owner }) => owner.startsWith("layout:"))?.route.slice("layout:".length)
  run(readOwners(chain, layout, layouts), match, () => undefined)
  for (const slot of slotLoads(match, undefined, true))
    run(readOwners(slot.match.chain, undefined, layouts), slot.match, () => slotInput(url, slot.match))
  return async ({ route: owner, key }) => {
    const outcome = await values.get(owner)
    if (outcome?.type === "reads" && Object.hasOwn(outcome.data, key!)) return outcome.data[key!]
    throw createError({ status: 500, message: `No lazy read ${key} of ${owner} fills its shell` })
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
