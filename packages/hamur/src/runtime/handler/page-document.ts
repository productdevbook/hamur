import type { RenderResult } from "../../adapter/types.ts"
import { inputOf, type HamurEvent } from "../../server/event.ts"
import type { DocumentTemplate } from "../../shared/document-template.ts"
import type { DocumentPolicy } from "./standalone.ts"
import { inlineScriptsOf, inlineStylesOf, scriptDigestsOf, type HeadRender } from "../../app/head.ts"
import { ISLAND_ELEMENTS_RULE } from "../../app/island.ts"
import { createNonce, requestNonce } from "../../server/csp.ts"
import { drainIfReady, holdBody, markReadyBody } from "../../server/handler.ts"
import { markStreamBody } from "../../server/telemetry/trace.ts"
import { cspHash } from "../../shared/csp.ts"
import { isPrerender, markNonce } from "../../shared/prerender.ts"
import { cspMetaTag, cspPolicy, hasUnrecordedScript } from "../csp.ts"
import { registrationOf } from "./assets.ts"
import {
  documentClose,
  documentEnd,
  documentStart,
  importMapTag,
  nonceMeta,
  rootOpen,
  type RenderHtmlParts,
  startTriggerScript,
  withImportMap,
} from "../document.ts"
import { diagnostic } from "../../shared/diagnostic-link.ts"
import { HAMUR_W2022 } from "../../shared/diagnostics/server/HAMUR_W2022.ts"
import { relay, NOINDEX_VALUE, type DocumentContext } from "./document.ts"

export const HTML_HEADERS = { "content-type": "text/html; charset=utf-8" }

const NOINDEX_META = `<meta name="robots" content="${NOINDEX_VALUE}">`
const ROBOTS_META = /^<meta\s(?=[^>]*\bname="robots")/i

const encoder = /* @__PURE__ */ new TextEncoder()

// Node reads a Response made from a Blob asynchronously part by part, which costs more than the copy.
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

interface PolicyAssets {
  integrity: string[]
  policies?: Map<string, string>
}

// A document context owns one manifest and policy. Only build scripts can key a policy variant.
const selections = new WeakMap<DocumentContext, WeakMap<object, Map<string, PolicyAssets>>>()

function sourcesFor(
  context: DocumentContext,
  assets: { entry: string; js: string[]; fixed?: boolean },
  bare: boolean,
  registered: boolean,
  foreign: string,
) {
  let variants: Map<string, PolicyAssets> | undefined
  if (assets.fixed) {
    let routes = selections.get(context)
    if (!routes) selections.set(context, (routes = new WeakMap()))
    variants = routes.get(assets)
    if (!variants) routes.set(assets, (variants = new Map()))
  }
  const key = String(Number(bare) + 2 * Number(registered)) + foreign
  let found = variants?.get(key)
  if (!found) {
    const { manifest } = context
    const registration = registered ? registrationOf(manifest) : undefined
    const integrity: string[] = []
    for (const url of [
      ...(bare ? [] : [assets.entry, ...assets.js, ...(foreign ? [foreign] : [])]),
      ...(registration?.files ?? []),
    ]) {
      const digest = manifest.integrity?.[url]
      if (digest) integrity.push("'" + digest + "'")
    }
    found = { integrity, policies: variants && new Map() }
    variants?.set(key, found)
  }
  return found
}

let islandStyleHash: string | undefined

function styleHash(text: string): Promise<string> {
  if (text !== ISLAND_ELEMENTS_RULE) return cspHash(text)
  if (islandStyleHash) return Promise.resolve(islandStyleHash)
  return cspHash(text).then((hash) => (islandStyleHash = hash))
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
  assets: { entry: string; js: string[]; fixed?: boolean },
  registered = false,
  fixedScripts?: string[],
  foreign = "",
): Promise<DocumentPolicy> {
  const { dev, csp, cspHeader, manifest, importMapSource, earlyText, devScripts } = context
  if (mode === "nonce") return { header: [cspHeader!, cspPolicy(csp!, { nonce })], path }
  const registration = registered ? registrationOf(manifest) : undefined
  const selected = sourcesFor(context, assets, bare, registered, foreign)
  const digests = scriptDigestsOf(head)
  const integrity = digests.length ? [...selected.integrity, ...digests] : selected.integrity
  const hashes: string[] = []
  if (importMapSource && !bare) hashes.push(await (context.importMapHash ??= cspHash(importMapSource)))
  if (registration?.importMapSource && bare)
    hashes.push(await (registration.importMapHash ??= cspHash(registration.importMapSource)))
  if (earlyText && !bare) hashes.push(await (context.earlyHash ??= cspHash(earlyText)))
  const inline = inlineScriptsOf(head)
  for (const text of inline) hashes.push(await cspHash(text))
  const fixed =
    fixedScripts &&
    fixedScripts.length === adapterHashes.length &&
    fixedScripts.every((hash, i) => hash === adapterHashes[i])
  for (const hash of adapterHashes) hashes.push(hash)
  const styles = inlineStylesOf(head)
  const styleHashes = styles.length ? await Promise.all([...new Set(styles)].map(styleHash)) : []
  if (isPrerender(inputOf(event)))
    return csp!.reportOnly
      ? { path }
      : { meta: cspMetaTag(cspPolicy(csp!, { hashes, styleHashes, integrity }, true)), path }
  const recorded = dev
    ? new Set([...hashes, ...(await (context.devScriptHashes ??= Promise.all(devScripts.map(cspHash))))])
    : undefined
  const key =
    selected.policies && fixed && !dev && !digests.length && !inline.length && !styles.length
      ? hashes.join(" ")
      : undefined
  let policy = key === undefined ? undefined : selected.policies!.get(key)
  if (policy === undefined) {
    policy = cspPolicy(csp!, { hashes, styleHashes, integrity })
    if (key !== undefined) selected.policies!.set(key, policy)
  }
  return {
    header: [cspHeader!, policy],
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
  if (policy?.header && !headers.has("content-security-policy") && !headers.has(policy.header[0])) {
    headers.set(policy.header[0], policy.header[1])
    for (const [name, value] of reportingHeader) headers.set(name, value)
  }
  const start = documentStart(parts, rootId, root, template, (context.rootOpening ??= rootOpen(rootId, root)))
  const end = (close = true) => {
    const late = tail?.()
    return documentEnd(parts, result.teleports, teleport, root, template, close, late)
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
