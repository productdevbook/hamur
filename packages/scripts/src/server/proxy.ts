import { getRequestIP, isHamurError, readBodyBytes, type HamurEvent } from "hamur/server"
import type { PrivacyFlags, ScriptProxy } from "../types.ts"

/** One vendor of `#hamur/scripts/proxy`: the origin every request goes to, the resolved flags and the parameters they reduce. */
export interface ProxyVendor {
  /** The entry's name, for the build's messages. */
  name: string
  upstream: string
  privacy: Required<PrivacyFlags>
  params: ScriptProxy["params"]
}

export interface CollectionProxyOptions {
  vendors: Record<string, ProxyVendor>
  fetch?: (input: string, init: RequestInit) => Promise<Response>
  /** Milliseconds for the upstream's answer, body included. */
  timeout?: number
}

export const PROXY_PATH = "/_hamur/scripts/p/"
export const PROXY_TIMEOUT = 10_000
const MAX_ANSWER_BYTES = 1024 * 1024
const METHODS = ["GET", "HEAD", "POST"]
const PASSED = ["accept", "content-type", "dnt", "sec-gpc"]
const ANSWERED = ["content-type", "cache-control", "expires", "last-modified", "etag"]
const COLLECTED =
  /^\s*(?:(?:text|application)\/(?:javascript|ecmascript)|application\/(?:[\w.+-]+\+)?json|text\/plain|image\/(?:gif|png))\s*(?:;|$)/i

const shown = (text: string): string => JSON.stringify(text.length > 64 ? `${text.slice(0, 64)}…` : text)

function fail(status: number, message: string, headers: Record<string, string> = {}): Response {
  return new Response(message, {
    status,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      ...headers,
    },
  })
}

/** IPv4 with its last octet 0; IPv6 with all but its first 48 bits 0, written short (`2001:db8:85a3::`); an IPv4-mapped IPv6 as its IPv4. `undefined` when it does not parse. */
export function anonymizeIP(address: string): string | undefined {
  const value = address
    .trim()
    .replace(/^\[|\]$/g, "")
    .replace(/%.*$/, "")
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(value)
  if (v4)
    return v4.slice(1).every((octet) => Number(octet) <= 255 && !/^0\d/.test(octet))
      ? `${Number(v4[1])}.${Number(v4[2])}.${Number(v4[3])}.0`
      : undefined
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(value)
  if (mapped) return anonymizeIP(mapped[1]!)
  if (!/^[0-9a-f:]+$/i.test(value) || !value.includes(":")) return undefined
  const halves = value.split("::")
  if (halves.length > 2) return undefined
  const groups = (part: string) => (part === "" ? [] : part.split(":"))
  const head = groups(halves[0]!)
  const tail = halves.length === 2 ? groups(halves[1]!) : []
  const missing = 8 - head.length - tail.length
  if (halves.length === 1 ? missing !== 0 : missing < 1) return undefined
  const all = [...head, ...Array<string>(halves.length === 2 ? missing : 0).fill("0"), ...tail]
  if (all.some((group) => !/^[0-9a-f]{1,4}$/i.test(group))) return undefined
  const kept = all.slice(0, 3).map((group) => parseInt(group, 16).toString(16))
  while (kept.at(-1) === "0") kept.pop()
  return `${kept.join(":")}::`
}

const FAMILIES: Array<[RegExp, string]> = [
  [/\bEdg(?:e|A|iOS)?\/(\d+)/, "Edge"],
  [/\b(?:OPR|Opera)\/(\d+)/, "Opera"],
  [/\bSamsungBrowser\/(\d+)/, "SamsungBrowser"],
  [/\b(?:Firefox|FxiOS)\/(\d+)/, "Firefox"],
  [/\b(?:Chrome|CriOS)\/(\d+)/, "Chrome"],
  [/\bVersion\/(\d+)[^ ]* (?:Mobile\/\S+ )?Safari\//, "Safari"],
]

/** `Mozilla/5.0 (…) Chrome/128.0.6613.84 Safari/537.36` → `Chrome/128`; a browser it does not know is `Other`. */
export function reduceUserAgent(userAgent: string): string {
  for (const [pattern, family] of FAMILIES) {
    const found = pattern.exec(userAgent)
    if (found) return `${family}/${found[1]}`
  }
  return "Other"
}

/** `en-US,en;q=0.9` → `en`. */
export const primaryLanguage = (value: string): string | undefined =>
  /^\s*([A-Za-z]{1,8})\b/.exec(value)?.[1]?.toLowerCase()

const round = (value: number, step: number): number => Math.round(value / step) * step

/** What `flag` leaves of one parameter's value; `undefined` removes it. */
export function reduceParam(flag: keyof PrivacyFlags, value: unknown): unknown {
  const text = typeof value === "string" ? value : typeof value === "number" ? String(value) : undefined
  switch (flag) {
    case "ip":
      return text === undefined ? undefined : anonymizeIP(text)
    case "language":
      return text === undefined ? undefined : primaryLanguage(text)
    case "screen":
      if (typeof value === "number") return round(value, 100)
      return text !== undefined && /\d/.test(text)
        ? text.replace(/\d+(?:\.\d+)?/g, (number) => String(round(Number(number), 100)))
        : undefined
    case "timezone":
      if (typeof value === "number") return round(value, 60)
      return text !== undefined && /^[+-]?\d+$/.test(text) ? String(round(Number(text), 60)) : undefined
    default:
      return undefined
  }
}

type Rules = Array<[keyof PrivacyFlags, string[]]>

function rulesOf(vendor: ProxyVendor): Rules {
  const rules: Rules = []
  for (const [flag, names] of Object.entries(vendor.params) as unknown as Rules)
    if (vendor.privacy[flag] && names?.length) rules.push([flag, names])
  return rules
}

/** The parameters of one query string reduced in place; `undefined` when nothing changed, so an untouched query keeps its own encoding. */
function reduceQuery(query: string, rules: Rules): string | undefined {
  const flags = new Map<string, keyof PrivacyFlags>()
  for (const [flag, names] of rules) for (const name of names) flags.set(name, flag)
  const params = new URLSearchParams()
  let changed = false
  for (const [name, value] of new URLSearchParams(query)) {
    const flag = flags.get(name)
    if (flag === undefined) {
      params.append(name, value)
      continue
    }
    changed = true
    const reduced = reduceParam(flag, value)
    if (reduced !== undefined) params.append(name, String(reduced))
  }
  return changed ? params.toString() : undefined
}

function reducePath(value: unknown, path: string[], flag: keyof PrivacyFlags): boolean {
  if (Array.isArray(value)) return value.map((item) => reducePath(item, path, flag)).some(Boolean)
  if (typeof value !== "object" || value === null) return false
  const record = value as Record<string, unknown>
  const [key, ...rest] = path as [string, ...string[]]
  if (!Object.hasOwn(record, key)) return false
  if (rest.length) return reducePath(record[key], rest, flag)
  const reduced = reduceParam(flag, record[key])
  if (reduced === undefined) delete record[key]
  else record[key] = reduced
  return true
}

/** A JSON body (dotted paths, each item of an array), or lines of `a=1&b=2`; a body that is not UTF-8 text is sent as it came. */
function reduceBody(bytes: Uint8Array, rules: Rules): Uint8Array {
  let text: string
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes)
  } catch {
    return bytes
  }
  if (/^\s*[[{]/.test(text)) {
    let body: unknown
    try {
      body = JSON.parse(text)
    } catch {
      return bytes
    }
    let changed = false
    for (const [flag, names] of rules)
      for (const name of names) changed = reducePath(body, name.split("."), flag) || changed
    return changed ? new TextEncoder().encode(JSON.stringify(body)) : bytes
  }
  if (!text.includes("=")) return bytes
  let changed = false
  const lines = text.split("\n").map((line) => {
    const reduced = reduceQuery(line, rules)
    if (reduced === undefined) return line
    changed = true
    return reduced
  })
  return changed ? new TextEncoder().encode(lines.join("\n")) : bytes
}

/** A path below the vendor that stays on its host: no empty, `.` or `..` segment, no slash or backslash hidden in an escape. */
function safePath(path: string): boolean {
  if (path === "") return true
  const segments = path.split("/").slice(1)
  return segments.every((segment, index) => {
    if (segment === "") return index === segments.length - 1
    let decoded: string
    try {
      decoded = decodeURIComponent(segment)
    } catch {
      return false
    }
    return decoded !== "." && decoded !== ".." && !/[\\/]/.test(decoded)
  })
}

class TimedOut extends Error {}
class TooLarge extends Error {}

async function readAnswer(response: Response, signal: AbortSignal): Promise<Uint8Array> {
  if (Number(response.headers.get("content-length")) > MAX_ANSWER_BYTES) {
    await response.body?.cancel().catch(() => {})
    throw new TooLarge()
  }
  if (!response.body) return new Uint8Array()
  const reader = response.body.getReader()
  signal.addEventListener("abort", () => void reader.cancel().catch(() => {}), { once: true })
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > MAX_ANSWER_BYTES) {
      await reader.cancel().catch(() => {})
      throw new TooLarge()
    }
    chunks.push(value)
  }
  if (signal.aborted) {
    await reader.cancel().catch(() => {})
    throw signal.reason
  }
  const bytes = new Uint8Array(size)
  let at = 0
  for (const chunk of chunks) {
    bytes.set(chunk, at)
    at += chunk.byteLength
  }
  return bytes
}

/**
 * `GET`, `POST` and `HEAD` of `<baseURL>_hamur/scripts/p/<vendor>/<path>?<query>` forwarded to `<upstream><path>?<query>`.
 * The host is the vendor's; the request gives only the path and the query below it. Only `accept`, `content-type`, `dnt` and `sec-gpc`
 * pass as sent; `user-agent`, `accept-language` and `x-forwarded-for` are written from the request under the flags, and every other
 * header (cookies, credentials, `host`, hop-by-hop, `x-hamur-*`) stays behind. A redirect is never followed, and no upstream cookie comes back.
 */
export function createCollectionProxy(options: CollectionProxyOptions): (event: HamurEvent) => Promise<Response> {
  const vendors = new Map(Object.entries(options.vendors))
  const timeout = options.timeout ?? PROXY_TIMEOUT
  return async (event) => {
    const url = event.url
    const at = url.pathname.indexOf(PROXY_PATH)
    const rest = at === -1 ? "" : url.pathname.slice(at + PROXY_PATH.length)
    const slash = rest.indexOf("/")
    const key = slash === -1 ? rest : rest.slice(0, slash)
    const vendor = vendors.get(key)
    if (!vendor) return fail(404, `scripts: no collection proxy for ${shown(key)}`)
    if (!METHODS.includes(event.request.method))
      return fail(405, "scripts: method not allowed", { allow: METHODS.join(", ") })
    const path = slash === -1 ? "" : rest.slice(slash)
    const base = new URL(vendor.upstream)
    const target = safePath(path) ? new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${path}`) : undefined
    if (!target || target.origin !== base.origin) return fail(400, `scripts: ${shown(path)} is not a collection path`)
    const rules = rulesOf(vendor)
    const query = url.search.slice(1)
    target.search = query === "" ? "" : (reduceQuery(query, rules) ?? query)

    let body: Uint8Array | undefined
    if (event.request.method === "POST") {
      try {
        body = await readBodyBytes(event)
      } catch (error) {
        if (isHamurError(error) && error.status === 413)
          return fail(413, "scripts: request body is larger than server.maxBodySize")
        throw error
      }
      if (body && rules.length) body = reduceBody(body, rules)
    }

    const sent = event.request.headers
    const headers = new Headers()
    for (const name of PASSED) {
      const value = sent.get(name)
      if (value !== null) headers.set(name, value)
    }
    const userAgent = sent.get("user-agent")
    if (userAgent !== null) headers.set("user-agent", vendor.privacy.userAgent ? reduceUserAgent(userAgent) : userAgent)
    const language = sent.get("accept-language")
    const shownLanguage = language === null ? undefined : vendor.privacy.language ? primaryLanguage(language) : language
    if (shownLanguage) headers.set("accept-language", shownLanguage)
    const address = getRequestIP(event)
    const forwarded =
      address === undefined
        ? undefined
        : vendor.privacy.ip
          ? anonymizeIP(address)
          : anonymizeIP(address) && address.trim()
    if (forwarded) headers.set("x-forwarded-for", forwarded)

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(new TimedOut()), timeout)
    try {
      const answer = await (options.fetch ?? fetch)(target.href, {
        method: event.request.method,
        headers,
        redirect: "manual",
        signal: controller.signal,
        ...(body ? { body: body as Uint8Array<ArrayBuffer> } : {}),
      })
      if (answer.status >= 500 || (answer.status >= 300 && answer.status < 400)) {
        await answer.body?.cancel().catch(() => {})
        return fail(502, `scripts: ${key} answered ${answer.status}`)
      }
      // A collector never needs HTML or the like, which would run on the app's origin.
      if (
        answer.status !== 204 &&
        answer.body !== null &&
        answer.headers.get("content-length") !== "0" &&
        !COLLECTED.test(answer.headers.get("content-type") ?? "")
      ) {
        await answer.body.cancel().catch(() => {})
        return fail(502, `scripts: ${key} answered ${answer.status}`)
      }
      if (event.request.method === "HEAD") await answer.body?.cancel().catch(() => {})
      const bytes =
        event.request.method === "HEAD" || answer.status === 204
          ? undefined
          : await readAnswer(answer, controller.signal)
      const out = new Headers({ "x-content-type-options": "nosniff" })
      for (const name of ANSWERED) {
        const value = answer.headers.get(name)
        if (value !== null) out.set(name, value)
      }
      if (!out.has("cache-control")) out.set("cache-control", "no-store")
      return new Response(bytes && bytes.byteLength ? (bytes as Uint8Array<ArrayBuffer>) : null, {
        status: answer.status,
        headers: out,
      })
    } catch (error) {
      if (controller.signal.aborted && controller.signal.reason instanceof TimedOut)
        return fail(504, `scripts: ${key} timed out after ${timeout / 1000} s`)
      if (error instanceof TooLarge)
        return fail(502, `scripts: ${key} answered more than ${MAX_ANSWER_BYTES / 1024 / 1024} MiB`)
      return fail(502, `scripts: ${key} could not be reached`)
    } finally {
      clearTimeout(timer)
    }
  }
}
