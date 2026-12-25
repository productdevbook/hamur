import type { AppContext } from "../../app/app.ts"
import type { HamurError } from "../../app/error.ts"
import type { ResolvedRoute } from "../../adapter/types.ts"
import type { LayoutMap, LazyRoute, TableMatch } from "../../app/routes.ts"
import { inputOf, type HamurEvent } from "../../server/event.ts"
import type { DeferredValues } from "../deferred.ts"
import type { Manifest } from "../../build/context.ts"
import type { ServerComponentModule } from "../server-components.ts"
import { createError } from "../../app/error.ts"
import { sealResponse } from "../../app/response.ts"
import { readPlace } from "../../app/read-place.ts"
import { slotInput, slotsWithReads } from "../../app/routes.ts"
import { requestNonce } from "../../server/csp.ts"
import { markStreamBody } from "../../server/telemetry/trace.ts"
import { settledOf } from "../../shared/deferred.ts"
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
  layouts: LayoutMap
  readsOf: (
    event: HamurEvent,
    owners: ReadOwner[],
    place: ReadPlace & { path: string; lost?: boolean },
    runs: ReadRuns,
  ) => Promise<ReadOutcome[]>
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
 * each settles, the resolve script of a deferred hole from this request's lazy reads and the HTML of a server island rendered
 * for this request, then the close. Of the reads only the lazy ones run, so a holding read stays the build's. Nothing else they give is sent: the shell outside its holes is the build's, and its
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
  route: ResolvedRoute,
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
  const readHoles = shell.holes.filter((hole): hole is DeferredHole => hole.kind === "deferred")
  const islandHoles = shell.holes.filter(
    (hole): hole is Extract<ShellHole, { kind: "server-island" }> => hole.kind === "server-island",
  )
  const stops: Array<() => void> = []
  let stopped = false
  const stop = () => {
    stopped = true
    for (const halt of stops) halt()
  }
  const sources: Array<() => Promise<string | undefined>> = []
  if (readHoles.length) {
    const valueOf = lazyValues(context, event, url, match, chain, route, readHoles)
    const size = Math.max(...readHoles.map((hole) => hole.id)) + 1
    const raws: Promise<unknown>[] = Array.from({ length: size }, () => Promise.resolve(undefined))
    const roots: string[] = Array.from({ length: size }, () => "payload.reads")
    for (const hole of readHoles) {
      raws[hole.id] = valueOf(hole)
      roots[hole.id] = formatPath("payload.reads", [hole.level, hole.read])
    }
    const settling = settleWithin(raws, {
      timeout: streamTimeout,
      mask: maskRendered(event),
      signal: inputOf(event).signal,
    })
    stops.push(settling.stop)
    sources.push(
      resolveScripts(
        event,
        app,
        nonce,
        { ...settling, ids: new Map(), roots },
        readHoles.map((hole) => hole.id),
      ),
    )
  }
  if (islandHoles.length) {
    let previous: Promise<unknown> = Promise.resolve()
    const { signal } = inputOf(event)
    const renders = islandHoles.map((hole, index) => {
      // An island nothing can send any more is not started; its wait already ended, so the value is ignored.
      const html = previous.then(() =>
        stopped || signal.aborted || settledOf(islands.promises[index]!)
          ? undefined
          : islandHoleHtml(context, event, hole),
      )
      previous = html.catch(() => {})
      return html
    })
    const islands = settleWithin(renders, { timeout: streamTimeout, mask: maskRendered(event), signal })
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

/** Runs the lazy reads that fill `holes`, and no other read, for this request: the value of each by its hole. */
function lazyValues(
  { layouts, readsOf }: ShellContext,
  event: HamurEvent,
  url: URL,
  match: TableMatch,
  chain: LazyRoute[],
  route: ResolvedRoute,
  holes: DeferredHole[],
): (hole: DeferredHole) => Promise<unknown> {
  const runs: ReadRuns = new Map()
  const values = new Map<string, Promise<ReadOutcome | undefined>>()
  const run = (owners: ReadOwner[], page: TableMatch, input: () => ReturnType<typeof slotInput> | undefined) => {
    const filling = pickReads(owners, ({ name: level }, name) =>
      holes.some((hole) => hole.level === level && hole.read === name),
    ).filter(({ calls }) => Object.keys(calls).length > 0)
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
  const layout = holes.find(({ level }) => level.startsWith("layout:"))?.level.slice("layout:".length)
  run(readOwners(chain, layout, layouts), match, () => undefined)
  for (const slot of slotsWithReads(match))
    run(readOwners(slot.match.chain, undefined, layouts), slot.match, () => slotInput(url, slot.match))
  return async ({ level, read }) => {
    const outcome = await values.get(level)
    if (outcome?.type === "reads" && Object.hasOwn(outcome.data, read)) return outcome.data[read]
    throw createError({ status: 500, message: `No lazy read ${read} of ${level} fills its shell` })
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
