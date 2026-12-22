import { closing, mask } from "../../build/source-scan.ts"
import { SCRIPT_FILE } from "../../scan/pages.ts"
import { CDN_CACHE_HEADERS } from "../../shared/shells.ts"
import { importsIn, valueEnd } from "./load-file.ts"
import { specifiersOf, type AppFiles } from "./load-kinds.ts"

/** What a handler says of its own answer: a load gave it to the document, and a read does not. */
const OWN = new Set<string>([
  "cache-control",
  "x-accel-expires",
  ...CDN_CACHE_HEADERS,
  "expires",
  "age",
  "etag",
  "last-modified",
  "content-type",
  "content-length",
  "content-encoding",
  "content-range",
  "content-location",
  "content-disposition",
  "content-digest",
])
/** The headers `handleCacheHeaders` of `hamur/server` sets, by its options. */
const VALIDATORS: Array<[option: RegExp, name: string]> = [
  [/(?<![\w$.])etag(?![\w$])/, "etag"],
  [/(?<![\w$.])modifiedTime(?![\w$])/, "last-modified"],
  [/(?<![\w$.])(?:maxAge|cacheControls)(?![\w$])/, "cache-control"],
]
/** The other helpers of `hamur/server` that set headers on the answer: what they are handed after the event names them. */
const SETTERS = ["setHeader", "appendHeader", "setHeaders"]
const HAMUR = /^(?:hamur|@hamur)(?:\/|$)/
const WRITE = /([\w$]+(?:\s*\(\s*\))?(?:\s*[?!]?\.\s*[\w$]+(?:\s*\(\s*\))?)*)\s*[?!]?\.\s*(?:set|append)\s*\(\s*/g
const ANSWER = /(?<![\w$])response\s*[?!]?\.\s*headers$/

export interface AnswerHeaders {
  names: string[]
  /** It sets headers whose names the text does not say. */
  unread: boolean
}

/** The headers the code of the file sets on the answer. */
function headersIn(files: AppFiles, path: string, source: string): AnswerHeaders {
  const masked = mask(source, { jsx: false })
  const names = new Set<string>()
  let unread = false
  const quoted = (start: number, end: number) => {
    const found = [...source.slice(start, end).matchAll(/(["'`])([\w-]+)\1/g)].map((each) => each[2]!.toLowerCase())
    for (const name of found) if (OWN.has(name)) names.add(name)
    return found.length > 0
  }
  /** The names of a list or a call, quoted or as the keys of an object. */
  const named = (start: number, end: number) => {
    const keys = [...masked.slice(start, end).matchAll(/[{,]\s*([\w$]+)\s*:/g)].map((each) => each[1]!.toLowerCase())
    for (const key of keys) if (OWN.has(key)) names.add(key)
    return quoted(start, end) || keys.length > 0
  }
  const made = (name: string) =>
    new RegExp(`(?<![\\w$.])${name.replaceAll("$", "\\$")}\\s*(?::[^=;]+)?=(?![=>])\\s*`).exec(masked)
  /** Whether `headers`, the receiver of a write, belong to something this file made for itself. */
  const isOther = (receiver: string): boolean => {
    const root = /^[\w$]+/.exec(receiver)![0]
    const found = made(root)
    const value = found && masked.slice(found.index + found[0].length)
    if (ANSWER.test(receiver)) return Boolean(value && /^(?:await(?![\w$])|new(?![\w$])|fetch\s*\()/.test(value))
    if (value) return !/^[^;\n]*(?<![\w$])response(?![\w$])/.test(value)
    if (
      new RegExp(`\\{[^{}]*(?<![\\w$])${root.replaceAll("$", "\\$")}(?![\\w$])[^{}]*\\}\\s*=[^;\\n]*response`).test(
        masked,
      )
    )
      return false
    return !/headers$/i.test(receiver)
  }
  for (const { index, 0: text, 1: receiver } of masked.matchAll(WRITE)) {
    if (isOther(receiver!)) continue
    const at = index + text.length
    const quote = /^["'`]/.exec(masked.slice(at))?.[0]
    if (!quote || !quoted(at, masked.indexOf(quote, at + 1) + 1)) unread = true
  }
  for (const { index, 0: text } of masked.matchAll(
    /(?<![\w$])(?:response\s*\.\s*headers|event\s*\.\s*response)\s*=(?![=>])\s*/g,
  )) {
    const at = index + text.length
    if (!quoted(at, valueEnd(masked, at))) unread = true
  }
  for (const { index, 0: text } of masked.matchAll(/(?<![\w$.])(?:new\s+Response|Response\s*\.\s*json)\s*\(/g)) {
    const open = index + text.length - 1
    const args = masked.slice(open + 1, closing(masked, open))
    const headers = /(?<![\w$.])headers(?![\w$])\s*:?\s*/.exec(args)
    if (!headers) continue
    const at = open + 1 + headers.index + headers[0].length
    if (masked[at] !== "{" || !named(at, closing(masked, at))) unread = true
  }
  if (/(?<![\w$.])Object\s*\.\s*assign\s*\(\s*[\w$.\s()]*response/.test(masked)) unread = true
  for (const { specifier, bindings } of importsIn(source, masked)) {
    const own = specifier === "hamur/server"
    if (!own && (HAMUR.test(specifier) || files.resolve(path, specifier) !== undefined)) continue
    for (const { imported, local, kind } of bindings) {
      const name = local.replaceAll("$", "\\$")
      if (!own) {
        if (
          new RegExp(
            `(?<![\\w$.])${name}(?:\\s*\\.\\s*[\\w$]+)*\\s*\\([^()]*(?<![\\w$.])(?:event|response)(?![\\w$]|\\s*:|\\s*\\.\\s*request)`,
          ).test(masked)
        )
          unread = true
        continue
      }
      const helpers = ["handleCacheHeaders", ...SETTERS]
      if (kind === "named" && !helpers.includes(imported)) continue
      const called = kind === "named" ? name : `${name}\\s*\\.\\s*(?:${helpers.join("|")})`
      // handed on without a call, it sets what this file does not say
      const uses = [...masked.matchAll(new RegExp(`(?<![\\w$.])${called}(?![\\w$])`, "g"))]
      const calls = [...masked.matchAll(new RegExp(`(?<![\\w$.])${called}\\s*\\(`, "g"))]
      if (uses.length > calls.length + (kind === "named" ? 1 : 0)) unread = true
      for (const { index, 0: text } of calls) {
        const open = index + text.length - 1
        const end = closing(masked, open)
        const args = masked.slice(open + 1, end)
        const helper = kind === "named" ? imported : /([\w$]+)\s*\($/.exec(text)![1]!
        if (SETTERS.includes(helper)) {
          const from = open + 1 + args.indexOf(",") + 1
          const plain = helper === "setHeaders" ? /^\s*\{[^.[]*\}\s*,?\s*$/ : /^\s*["'`]/
          const written = masked.slice(from, end)
          const until = helper === "setHeaders" ? end : from + (/,/.exec(written)?.index ?? written.length)
          if (!plain.test(written) || !named(from, until)) unread = true
          continue
        }
        const found = args.includes("...") ? [] : VALIDATORS.filter(([option]) => option.test(args))
        for (const [, header] of found.length ? found : VALIDATORS) names.add(header)
      }
    }
  }
  return { names: [...names], unread }
}

/** The headers the handler's file and the files it reaches set on the answer, by file. */
export function answerHeaders(files: AppFiles, path: string): Map<string, AnswerHeaders> {
  const found = new Map<string, AnswerHeaders>()
  const seen = new Set([path])
  for (const from of seen) {
    const source = SCRIPT_FILE.test(from) ? files.text(from) : undefined
    if (source === undefined) continue
    const headers = headersIn(files, from, source)
    if (headers.names.length || headers.unread) found.set(from, headers)
    for (const specifier of specifiersOf(from, source)) {
      const target = files.resolve(from, specifier)
      if (target !== undefined && target !== files.door) seen.add(target)
    }
  }
  return found
}
