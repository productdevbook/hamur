import type { RenderResult } from "../../adapter/types.ts"
import type { AppHooks } from "../../app/hooks.ts"
import type { Manifest } from "../../build/context.ts"
import type { ResolvedCsp } from "../../config/types.ts"
import type { Logger } from "../../log/logger.ts"
import type { ErrorPhase, ErrorReporter } from "../../server/error-context.ts"
import { inputOf, type HamurEvent } from "../../server/event.ts"
import type { ServerHooks } from "../../server/plugin.ts"
import type { DocumentTemplate } from "../../shared/document-template.ts"
import type { SiteConfig } from "../../shared/site.ts"
import type { DocumentPolicy } from "./standalone.ts"
import { inlineScriptsOf, inlineStylesOf, scriptDigestsOf, type HeadRender } from "../../app/head.ts"
import { hasHook, hookEach, type Hooks } from "../../hooks/index.ts"
import { createNonce, requestNonce } from "../../server/csp.ts"
import { drainIfReady, holdBody, markReadyBody } from "../../server/handler.ts"
import { isStreamBody, markStreamBody } from "../../server/telemetry/trace.ts"
import { cspHash } from "../../shared/csp.ts"
import { hasNonce, isPrerender, markNonce } from "../../shared/prerender.ts"
import { cspMetaTag, cspPolicy, hasUnrecordedScript } from "../csp.ts"
import { registrationOf } from "./assets.ts"
import {
  documentClose,
  documentEnd,
  documentStart,
  importMapTag,
  nonceMeta,
  type RenderHtmlParts,
  type RootElement,
  startTriggerScript,
  type TeleportElement,
  withImportMap,
} from "../document.ts"
import { diagnostic } from "../../shared/diagnostic-link.ts"
import { HAMUR_W2022 } from "../../shared/diagnostics/server/HAMUR_W2022.ts"
import { HTML_HEADERS } from "./render.ts"

const encoder = /* @__PURE__ */ new TextEncoder()

/** What a document of a site that is not indexable says in the header and in the head. */
export const NOINDEX_VALUE = "noindex, nofollow"
const NOINDEX_META = `<meta name="robots" content="${NOINDEX_VALUE}">`
const ROBOTS_META = /^<meta\s(?=[^>]*\bname="robots")/i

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

// Not a Blob: Node reads a Response made from one back asynchronously part by part, which costs more than the copy.
function joined(parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(parts.reduce((total, part) => total + part.byteLength, 0))
  let offset = 0
  for (const part of parts) {
    bytes.set(part, offset)
    offset += part.byteLength
  }
  return bytes
}

function oneChunk(text: string): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      if (text) controller.enqueue(encoder.encode(text))
      controller.close()
    },
  })
}

/** The head with the `csp-nonce` meta, the import map, the early importer and the speculation rules after its leading charset and viewport metas. */
export function documentTags(
  context: DocumentContext,
  event: HamurEvent,
  head: string[],
  nonce: string | undefined,
  bare = !context.scripts,
  ...more: string[]
): string[] {
  const { siteOf, importMap, importMapSource, earlyText, earlyTag } = context
  const tags =
    siteOf(event)?.indexable === false ? [...head.filter((tag) => !ROBOTS_META.test(tag)), NOINDEX_META] : head
  if (bare) return withImportMap(tags, ...more)
  return nonce
    ? withImportMap(
        tags,
        nonceMeta(nonce),
        importMapTag(importMapSource, nonce),
        earlyText ? startTriggerScript(earlyText, nonce) : "",
        ...more,
      )
    : withImportMap(tags, importMap, earlyTag, ...more)
}

/** How a document's inline scripts are allowed under `server.csp`; a nonce the app set wins, and `nonce` makes one when there is none. */
export function documentMode(
  context: DocumentContext,
  event: HamurEvent,
  cached: boolean,
): "nonce" | "hash" | undefined {
  const { csp } = context
  if (!csp) return undefined
  if (requestNonce(event)) return "nonce"
  const mode = csp.mode === "auto" ? (cached || isPrerender(inputOf(event)) ? "hash" : "nonce") : csp.mode
  if (mode === "nonce") event.context.nonce = createNonce()
  return mode
}

/**
 * A hash document lists the import map, the `useHead` scripts and the adapter's, each recorded where it is written; a
 * prerendered one carries a `<meta>`. With `build.sri` the digests of the entry and its `modulepreload` links join them.
 */
export async function documentPolicy(
  context: DocumentContext,
  event: HamurEvent,
  mode: "nonce" | "hash",
  nonce: string | undefined,
  head: HeadRender,
  adapterHashes: readonly string[],
  bare: boolean,
  path: string,
  assets: { entry: string; js: string[] },
  registered = false,
): Promise<DocumentPolicy> {
  const { dev, csp, cspHeader, manifest, importMapSource, earlyText, devScripts } = context
  if (mode === "nonce") return { header: [cspHeader!, cspPolicy(csp!, { nonce })], path }
  const registration = registered ? registrationOf(manifest) : undefined
  const integrity = [
    ...new Set([
      ...[...(bare ? [] : [assets.entry, ...assets.js]), ...(registration?.files ?? [])].flatMap((url) =>
        manifest.integrity?.[url] ? [`'${manifest.integrity[url]}'`] : [],
      ),
      ...scriptDigestsOf(head),
    ]),
  ]
  const hashes = new Set<string>()
  if (importMapSource && !bare) hashes.add(await (context.importMapHash ??= cspHash(importMapSource)))
  if (registration?.importMapSource && bare)
    hashes.add(await (registration.importMapHash ??= cspHash(registration.importMapSource)))
  if (earlyText && !bare) hashes.add(await (context.earlyHash ??= cspHash(earlyText)))
  for (const text of inlineScriptsOf(head)) hashes.add(await cspHash(text))
  for (const hash of adapterHashes) hashes.add(hash)
  const listed = [...hashes]
  const styleHashes = await Promise.all([...new Set(inlineStylesOf(head))].map((text) => cspHash(text)))
  if (isPrerender(inputOf(event)))
    return csp!.reportOnly
      ? { path }
      : { meta: cspMetaTag(cspPolicy(csp!, { hashes: listed, styleHashes, integrity }, true)), path }
  const recorded = dev
    ? new Set([...listed, ...(await (context.devScriptHashes ??= Promise.all(devScripts.map(cspHash))))])
    : undefined
  return {
    header: [cspHeader!, cspPolicy(csp!, { hashes: listed, styleHashes, integrity })],
    ...(recorded ? { recorded } : {}),
    path,
  }
}

/** `hamur dev`: one warning per path for an inline script of a hash document that Hamur and the adapter did not write. */
async function warnUnrecorded(context: DocumentContext, html: string, policy: DocumentPolicy): Promise<void> {
  const { scannedPaths, log } = context
  if (!policy.recorded || scannedPaths.has(policy.path)) return
  if (!(await hasUnrecordedScript(html, policy.recorded))) return
  scannedPaths.add(policy.path)
  log.hamur.warn(diagnostic(HAMUR_W2022, { path: policy.path }))
}

/** `transform`: the `render:stream` hooks; a document sent whole is read through them to its end. `preloads`: the entry of `parts.bodyAppend` that a body sent in parts has after its first part instead, and what it is there. */
export async function respond(
  context: DocumentContext,
  result: RenderResult,
  parts: RenderHtmlParts,
  status: number,
  extra?: Headers,
  text?: string,
  tail?: () => string,
  policy?: DocumentPolicy,
  template?: DocumentTemplate,
  scripts?: () => Promise<string | undefined>,
  stop?: () => void,
  transform?: (stream: ReadableStream<Uint8Array>) => Promise<ReadableStream<Uint8Array>>,
  preloads?: { tags: string; script: () => string },
): Promise<Response> {
  const { rootId, root, teleport, reportingHeader, answerSources } = context
  const headers = new Headers(extra)
  headers.set("content-type", HTML_HEADERS["content-type"])
  if (parts.nonce) headers.set("cache-control", "no-store")
  if (policy?.header && !headers.has("content-security-policy") && !headers.has(policy.header[0]))
    for (const [name, value] of [policy.header, ...reportingHeader]) headers.set(name, value)
  const start = documentStart(parts, rootId, root, template)
  const end = (close = true) => {
    const late = tail?.()
    return documentEnd(
      late ? { ...parts, bodyAppend: [...parts.bodyAppend, late] } : parts,
      result.teleports,
      teleport,
      root,
      template,
      close,
    )
  }
  const mark = (response: Response) => (parts.nonce ? markNonce(response) : response)
  const init = { status, ...(text ? { statusText: text } : {}), headers }
  if (typeof result.body === "string" && !scripts) {
    const html = `${start}${parts.body}${end()}`
    if (policy?.recorded) await warnUnrecorded(context, html, policy)
    const sent = transform ? await new Response(await transform(oneChunk(html))).text() : html
    return mark(holdBody(markReadyBody(new Response(sent, init)), sent))
  }
  let body = typeof result.body === "string" ? oneChunk(parts.body) : result.body
  if (typeof result.body !== "string" && !scripts && !transform && typeof setImmediate === "function") {
    const drained = await drainIfReady(result.body)
    if ("stream" in drained) body = drained.stream
    else {
      const html = joined([encoder.encode(start), ...drained.chunks, encoder.encode(end())])
      if (policy?.recorded) await warnUnrecorded(context, new TextDecoder().decode(html), policy)
      return mark(holdBody(markReadyBody(new Response(html, init)), html))
    }
  }
  const source: { cancel?: (reason: unknown) => void } = {}
  const answer = async (stream: ReadableStream<Uint8Array>) => {
    let piped = stream
    if (transform) {
      try {
        piped = await transform(stream)
      } catch (error) {
        source.cancel?.(error)
        stop?.()
        throw error
      }
    }
    const response = markStreamBody(mark(new Response(piped, init)))
    answerSources.set(response, source.cancel!)
    return response
  }
  const shell =
    preloads?.tags && typeof result.body !== "string"
      ? () => {
          const at = parts.bodyAppend.indexOf(preloads.tags)
          if (at < 0) return ""
          parts.bodyAppend.splice(at, 1)
          return preloads.script()
        }
      : undefined
  if (!scripts) return answer(relay(body, start, end, undefined, undefined, source, shell))
  let closed = false
  const rest = async () => {
    if (closed) return undefined
    const script = await scripts()
    if (script !== undefined) return script
    closed = true
    return documentClose(template)
  }
  return answer(relay(body, start, () => end(false), stop, rest, source, shell))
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
