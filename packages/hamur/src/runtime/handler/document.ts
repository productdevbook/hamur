import type { AppHooks } from "../../app/hooks.ts"
import type { Manifest } from "../../build/context.ts"
import type { ResolvedCsp } from "../../config/types.ts"
import type { Logger } from "../../log/logger.ts"
import type { ErrorPhase, ErrorReporter } from "../../server/error-context.ts"
import type { HamurEvent } from "../../server/event.ts"
import type { ServerHooks } from "../../server/plugin.ts"
import type { SiteConfig } from "../../shared/site.ts"
import { hasHook, hookEach, type Hooks } from "../../hooks/index.ts"
import { isStreamBody, markStreamBody } from "../../server/telemetry/trace.ts"
import { hasNonce, markNonce } from "../../shared/prerender.ts"
import type { RootElement, TeleportElement } from "../document.ts"

const encoder = /* @__PURE__ */ new TextEncoder()

/** What a document of a site that is not indexable says in the header and in the head. */
export const NOINDEX_VALUE = "noindex, nofollow"

/**
 * What the document assembly reads: the root and teleport elements, the import map and early importer, the CSP and its
 * reporting header, the `render:response` hooks and the error reporting. It keeps the import map's, the early
 * importer's and the dev scripts' hashes once made, the paths already scanned for an unrecorded script and the source
 * of each streamed answer.
 */
export interface DocumentContext {
  dev: boolean
  scripts: boolean
  rootId: string
  root: RootElement
  rootOpening?: string
  teleport: TeleportElement
  manifest: Manifest
  importMap: string
  importMapSource: string
  importMapHash?: Promise<string>
  earlyText: string
  earlyTag: string
  earlyHash?: Promise<string>
  csp: ResolvedCsp | undefined
  cspHeader: string | undefined
  reportingHeader: Array<[string, string]>
  devScripts: readonly string[]
  devScriptHashes?: Promise<string[]>
  scannedPaths: Set<string>
  /** What stops a streamed document's source and deferred values, for a `render:response` hook that locked its body and threw. */
  answerSources: WeakMap<Response, (reason: unknown) => void>
  hooks: Hooks<ServerHooks & AppHooks>
  log: { hamur: Pick<Logger, "warn"> }
  siteOf: (event: HamurEvent) => SiteConfig | undefined
  report: (raw: unknown, event: HamurEvent, phase: ErrorPhase, options?: Parameters<ErrorReporter>[3]) => Promise<void>
}

/**
 * `start`, the body, `end()`, then each text `rest` gives until it gives `undefined` (the resolve scripts and the
 * document's close). `handle.cancel` stops the source and calls `done` even while the stream is locked. `shell` gives what
 * follows the first part of the body the source has to wait after, where that part ends with a tag.
 */
export function relay(
  source: ReadableStream<Uint8Array>,
  start: string,
  end: () => string,
  done?: () => void,
  rest?: () => Promise<string | undefined>,
  handle?: { cancel?: (reason: unknown) => void },
  shell?: () => string,
): ReadableStream<Uint8Array> {
  const reader = source.getReader()
  let ahead: ReturnType<typeof reader.read> | undefined
  let started = false
  let reading = true
  let cancelled = false
  if (handle) {
    handle.cancel = (reason) => {
      if (cancelled) return
      cancelled = true
      done?.()
      void reader.cancel(reason).catch(() => {})
    }
  }
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (!started) {
        started = true
        if (start) return controller.enqueue(encoder.encode(start))
      }
      if (reading) {
        let chunk
        try {
          chunk = await (ahead ?? reader.read())
          ahead = undefined
        } catch (error) {
          done?.()
          throw error
        }
        if (cancelled) return
        if (!chunk.done) {
          controller.enqueue(chunk.value)
          if (!shell || chunk.value.at(-1) !== TAG_END) return
          ahead = reader.read()
          if (!(await waits(ahead)) || cancelled) return
          const text = shell()
          shell = undefined
          if (text) controller.enqueue(encoder.encode(text))
          return
        }
        reading = false
        const tail = end()
        if (tail) controller.enqueue(encoder.encode(tail))
        if (tail && rest) return
      }
      let text: string | undefined
      try {
        text = await rest?.()
      } catch (error) {
        done?.()
        throw error
      }
      if (cancelled) return
      if (text !== undefined) return controller.enqueue(encoder.encode(text))
      done?.()
      controller.close()
    },
    cancel(reason) {
      cancelled = true
      done?.()
      return reader.cancel(reason)
    },
  })
}

const TAG_END = 62

/** True when a task ran before `read` settled. */
function waits(read: Promise<unknown>): Promise<boolean> {
  return new Promise((resolve) => {
    const settled = () => resolve(false)
    read.then(settled, settled)
    if (typeof setImmediate === "function") setImmediate(resolve, true)
    else setTimeout(resolve, 0, true)
  })
}

/**
 * A page's document or error page through each `render:response` hook. A throw is reported and leaves the answer as
 * it was, unless the hook read or locked its body: then it is rethrown and the error page answers.
 */
export async function responseHooks(
  context: DocumentContext,
  response: Response,
  event: HamurEvent,
): Promise<Response> {
  const { hooks, report, answerSources } = context
  if ((response.status >= 300 && response.status < 400) || !hasHook(hooks, "render:response")) return response
  let answer = response
  await hookEach(hooks, "render:response", async (hook) => {
    let next: Response | void
    try {
      next = await hook(answer, { event })
    } catch (error) {
      if (answer.bodyUsed || answer.body?.locked) {
        answerSources.get(answer)?.(error)
        throw error
      }
      await report(error, event, "hook", { handled: false })
      return
    }
    if (!next || next === answer) return
    if (answer.body && next.body !== answer.body && !answer.bodyUsed && !answer.body.locked)
      void answer.body.cancel().catch(() => {})
    else {
      const cancel = answerSources.get(answer)
      if (cancel && next.body) answerSources.set(next, cancel)
    }
    if (isStreamBody(answer) && next.body) markStreamBody(next)
    if (hasNonce(answer)) markNonce(next)
    answer = next
  })
  return answer
}
