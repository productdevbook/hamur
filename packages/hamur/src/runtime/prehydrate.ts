import { PREHYDRATE_ATTRIBUTE, prehydrateScripts } from "../adapter/prehydrate.ts"
import type { RenderResult } from "../adapter/types.ts"
import { cspHash } from "../shared/csp.ts"
import { escapeHtml, escapeInlineScript } from "../shared/escape.ts"

const VOID = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
])
const RAW = new Set(["script", "style", "textarea", "title", "xmp", "iframe", "noembed", "noframes", "plaintext"])
const TAG_START = /[A-Za-z]/
const ATTRIBUTE = /\s*([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?|\s*\/?/y

/** The end of the tag that opens at `from` (after its `>`), skipping quoted attribute values; -1 when it is not complete yet. */
function tagEnd(html: string, from: number): number {
  let quote = ""
  for (let i = from + 1; i < html.length; i++) {
    const c = html[i]
    if (quote) {
      if (c === quote) quote = ""
    } else if (c === '"' || c === "'") quote = c
    else if (c === ">") return i + 1
  }
  return -1
}

/** The tag's name and the value of its `data-hamur-p`, read attribute by attribute so a value holding `<`, `>` or the name is not mistaken for it. */
function readTag(source: string): { name: string; id?: string } {
  const name = /^<([^\s/>]+)/.exec(source)![1]!
  ATTRIBUTE.lastIndex = name.length + 1
  let id: string | undefined
  while (ATTRIBUTE.lastIndex < source.length - 1) {
    const at = ATTRIBUTE.lastIndex
    const match = ATTRIBUTE.exec(source)
    if (!match || ATTRIBUTE.lastIndex === at) break
    if (match[1]?.toLowerCase() === PREHYDRATE_ATTRIBUTE) id = match[2] ?? match[3] ?? match[4] ?? ""
  }
  return { name: name.toLowerCase(), ...(id === undefined ? {} : { id }) }
}

export interface PrehydratePlacer {
  /** `text` with each recorded script written right after the element that carries its id; a construct cut at the end is held for the next call. */
  push(text: string): string
  /** What `push` still holds. */
  end(): string
}

/**
 * Places each `onPrehydrate` script after the end tag of the element marked `data-hamur-p="<id>"`. `tag(id)` is the
 * `<script>` of a recorded id and `undefined` for any other. The markup is read forward tag by tag, quoted attribute values,
 * comments and raw text skipped, so a `<` or `>` in a value never starts or ends a tag.
 */
export function prehydratePlacer(tag: (id: string) => string | undefined): PrehydratePlacer {
  let held = ""
  let depth = 0
  let closer: RegExp | undefined
  let closerLength = 0
  let comment = false
  const open: Array<{ depth: number; script: string }> = []

  function run(text: string, final: boolean): string {
    const html = held + text
    held = ""
    let out = ""
    let from = 0
    let i = 0
    const hold = (at: number) => {
      if (final) return html.length
      held = html.slice(at)
      return at
    }
    while (i < html.length) {
      if (closer) {
        closer.lastIndex = i
        const close = closer.exec(html)
        if (!close) {
          i = hold(Math.max(i, html.length - closerLength + 1))
          break
        }
        i = comment ? close.index + closerLength : close.index
        closer = undefined
        comment = false
        continue
      }
      if (html[i] !== "<") {
        const next = html.indexOf("<", i)
        i = next === -1 ? html.length : next
        continue
      }
      if (!final && html.length - i < 4 && "<!--".startsWith(html.slice(i))) {
        i = hold(i)
        break
      }
      if (html.startsWith("<!--", i)) {
        closer = /-->/g
        closerLength = 3
        comment = true
        i += 4
        continue
      }
      const next = html[i + 1]
      if (next === undefined && !final) {
        i = hold(i)
        break
      }
      if (next !== "/" && next !== "!" && next !== "?" && !TAG_START.test(next ?? "")) {
        i++
        continue
      }
      const end = tagEnd(html, i)
      if (end === -1) {
        i = hold(i)
        break
      }
      if (next === "/") {
        i = end
        if (!open.length) continue
        depth--
        const top = open.at(-1)!
        if (top.depth === depth) {
          out += html.slice(from, i) + top.script
          from = i
          open.pop()
        }
        continue
      }
      if (next === "!" || next === "?") {
        i = end
        continue
      }
      const { name, id } = readTag(html.slice(i, end))
      const script = id === undefined ? undefined : tag(id)
      i = end
      const empty = VOID.has(name) || html[end - 2] === "/"
      if (RAW.has(name) && !empty) {
        closer = new RegExp(`</${name}`, "gi")
        closerLength = name.length + 2
      }
      if (empty) {
        if (script) {
          out += html.slice(from, i) + script
          from = i
        }
        continue
      }
      if (script) {
        if (!open.length) depth = 0
        open.push({ depth, script })
      }
      if (open.length) depth++
    }
    return out + html.slice(from, i)
  }

  return { push: (text) => run(text, false), end: () => (held ? run("", true) : "") }
}

/** The length of an incomplete UTF-8 sequence at the end of `bytes`. */
function incompleteTail(bytes: Uint8Array): number {
  for (let back = 1; back <= Math.min(3, bytes.length); back++) {
    const byte = bytes[bytes.length - back]!
    if ((byte & 0xc0) === 0x80) continue
    const size = byte >= 0xf0 ? 4 : byte >= 0xe0 ? 3 : byte >= 0xc0 ? 2 : 1
    return size > back ? back : 0
  }
  return 0
}

/**
 * `body` with the scripts placed as the render records them. Bytes pass as they are until the first script is
 * recorded (its element is rendered after it), then the rest is placed as text. A chunk is read from `body` only when one is
 * asked for, so the body is read no further ahead than without the placer.
 */
export function placePrehydrateStream(
  body: ReadableStream<Uint8Array>,
  recorded: () => boolean,
  tag: (id: string) => string | undefined,
): ReadableStream<Uint8Array> {
  let placer: PrehydratePlacer | undefined
  let tail = new Uint8Array(0)
  const decoder = new TextDecoder()
  const encoder = new TextEncoder()
  const reader = body.getReader()
  const join = (chunk: Uint8Array) => (tail.length ? new Uint8Array([...tail, ...chunk]) : chunk)
  return new ReadableStream<Uint8Array>(
    {
      async pull(controller) {
        for (;;) {
          const { done, value } = await reader.read()
          if (done) {
            const text = placer ? placer.push(decoder.decode()) + placer.end() : ""
            if (text) controller.enqueue(encoder.encode(text))
            else if (tail.length) controller.enqueue(tail)
            controller.close()
            return
          }
          if (!placer && !recorded()) {
            const bytes = join(value)
            const cut = incompleteTail(bytes)
            tail = bytes.slice(bytes.length - cut)
            if (bytes.length > cut) return controller.enqueue(cut ? bytes.subarray(0, bytes.length - cut) : bytes)
            continue
          }
          placer ??= prehydratePlacer(tag)
          const bytes = join(value)
          tail = new Uint8Array(0)
          const text = placer.push(decoder.decode(bytes, { stream: true }))
          if (text) return controller.enqueue(encoder.encode(text))
        }
      },
      cancel: (reason) => reader.cancel(reason),
    },
    { highWaterMark: 0 },
  )
}

/** The `<script>` of each recorded id of `app` with `nonce`, adding the escaped text of each one it writes to `placed`. */
function scriptTag(app: object, nonce: string | undefined, placed?: Set<string>): (id: string) => string | undefined {
  const scripts = prehydrateScripts(app)
  return (id) => {
    const text = scripts.get(id)
    if (text === undefined) return undefined
    const escaped = escapeInlineScript(text)
    placed?.add(escaped)
    return `<script${nonce ? ` nonce="${escapeHtml(nonce)}"` : ""}>${escaped}</script>`
  }
}

/**
 * The render's body with the `onPrehydrate` scripts of `app` in place, each with `nonce`; on a hash document
 * (`scriptHashes`, whose body is a string) the hash of each placed script joins the list.
 */
export async function placePrehydrate(
  result: RenderResult,
  app: object,
  nonce: string | undefined,
  scriptHashes: string[] | undefined,
): Promise<RenderResult> {
  const scripts = prehydrateScripts(app)
  const placed = new Set<string>()
  const tag = scriptTag(app, nonce, placed)
  if (typeof result.body !== "string")
    return { ...result, body: placePrehydrateStream(result.body, () => scripts.size > 0, tag) }
  if (!scripts.size) return result
  const placer = prehydratePlacer(tag)
  const body = placer.push(result.body) + placer.end()
  if (scriptHashes) for (const text of placed) scriptHashes.push(await cspHash(text))
  return { ...result, body }
}

/** A streamed deferred part's HTML with the `onPrehydrate` scripts its render recorded; they run when the swap moves the part in. */
export function placePrehydrateHtml(html: string, app: object, nonce: string | undefined): string {
  if (!prehydrateScripts(app).size) return html
  const placer = prehydratePlacer(scriptTag(app, nonce))
  return placer.push(html) + placer.end()
}
