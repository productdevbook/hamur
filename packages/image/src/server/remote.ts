import { privateAddress } from "hamur/server/internal"
import { isRefusal, refuse, type ImageRefusal } from "./parse.ts"

export interface RemoteEnvironment {
  /** True when `image.domains` or an alias target allows `url`. */
  allowed(url: URL): boolean
  /** Every address of `hostname`. */
  lookup(hostname: string): Promise<string[]>
  fetch(url: string, init: BunFetchRequestInit): Promise<Response>
  maxBytes: number
  /** Milliseconds for the whole fetch: lookups, redirects and body. */
  timeout: number
  /** Milliseconds one address may take to answer while another is left to try. */
  connectTimeout: number
}

export interface RemoteImage {
  bytes: Uint8Array
  /** The final answer's strong `etag`; `undefined` for a weak one or none. */
  etag?: string
}

const REDIRECTS = 3
const REDIRECT_STATUS: readonly number[] = [301, 302, 303, 307, 308]
const STRONG_ETAG = /^"[^"]*"$/

const privateHost = (): ImageRefusal => refuse(403, "remote host resolves to a private address")

function literalOf(hostname: string): string | undefined {
  const bare = hostname.replace(/^\[|\]$/g, "")
  return /^[\d.]+$/.test(bare) || bare.includes(":") ? bare : undefined
}

/** `start` fetched at an address it checked, following at most 3 redirects, each target checked again, and read up to `maxBytes`. */
export async function fetchRemote(start: URL, env: RemoteEnvironment): Promise<RemoteImage | ImageRefusal> {
  const controller = new AbortController()
  const { signal } = controller
  const timer = setTimeout(() => controller.abort(), env.timeout)
  const aborted = new Promise<never>((_, reject) =>
    signal.addEventListener("abort", () => reject(signal.reason), { once: true }),
  )
  aborted.catch(() => {})
  const timedOut = () => refuse(504, `remote source timed out after ${env.timeout / 1000} s`)
  const failed = (): ImageRefusal => (signal.aborted ? timedOut() : refuse(502, "remote source could not be fetched"))

  async function addressesOf(hostname: string): Promise<{ literal: boolean; addresses: string[] } | ImageRefusal> {
    const literal = literalOf(hostname)
    if (literal !== undefined) return privateAddress(literal) ? privateHost() : { literal: true, addresses: [literal] }
    let addresses: string[]
    try {
      addresses = await Promise.race([env.lookup(hostname), aborted])
    } catch {
      return signal.aborted ? timedOut() : refuse(502, `remote host ${hostname} could not be resolved`)
    }
    if (!addresses.length) return refuse(502, `remote host ${hostname} could not be resolved`)
    return addresses.some(privateAddress) ? privateHost() : { literal: false, addresses }
  }

  /** One address: `connectTimeout` until its answer starts when another is left to try; the body always runs under the whole fetch's timer. */
  async function attempt(target: string, init: BunFetchRequestInit, last: boolean): Promise<Response> {
    if (last) return env.fetch(target, { ...init, signal })
    const own = new AbortController()
    const follow = () => own.abort(signal.reason)
    signal.addEventListener("abort", follow, { once: true })
    const wait = setTimeout(() => own.abort(), env.connectTimeout)
    try {
      return await env.fetch(target, { ...init, signal: own.signal })
    } catch (error) {
      signal.removeEventListener("abort", follow)
      throw error
    } finally {
      clearTimeout(wait)
    }
  }

  async function connect(url: URL, literal: boolean, addresses: string[]): Promise<Response> {
    const base: BunFetchRequestInit = { redirect: "manual", proxy: false }
    if (literal)
      return attempt(`${url.origin}${url.pathname}${url.search}`, { ...base, headers: { accept: "image/*" } }, true)
    let error: unknown
    for (const [i, address] of addresses.entries()) {
      const host = address.includes(":") ? `[${address}]` : address
      const target = `${url.protocol}//${host}${url.port ? `:${url.port}` : ""}${url.pathname}${url.search}`
      const init: BunFetchRequestInit = {
        ...base,
        headers: { accept: "image/*", host: url.host },
        ...(url.protocol === "https:" ? { tls: { serverName: url.hostname } } : {}),
      }
      try {
        return await attempt(target, init, i === addresses.length - 1)
      } catch (caught) {
        if (signal.aborted) throw caught
        error = caught
      }
    }
    throw error
  }

  async function readBody(response: Response): Promise<Uint8Array | ImageRefusal> {
    const tooLarge = () => refuse(413, "remote source is larger than image.maxBytes")
    if (Number(response.headers.get("content-length")) > env.maxBytes) {
      void response.body?.cancel().catch(() => {})
      return tooLarge()
    }
    if (!response.body) return new Uint8Array()
    const reader = response.body.getReader()
    const chunks: Uint8Array[] = []
    let total = 0
    try {
      for (;;) {
        const { done, value } = await Promise.race([reader.read(), aborted])
        if (done) break
        total += value.byteLength
        if (total > env.maxBytes) {
          void reader.cancel().catch(() => {})
          return tooLarge()
        }
        chunks.push(value)
      }
    } catch {
      void reader.cancel().catch(() => {})
      return failed()
    }
    const bytes = new Uint8Array(total)
    let at = 0
    for (const chunk of chunks) {
      bytes.set(chunk, at)
      at += chunk.byteLength
    }
    return bytes
  }

  let url = start
  try {
    for (let redirects = 0; ; redirects++) {
      const resolved = await addressesOf(url.hostname)
      if (isRefusal(resolved)) return resolved
      const response = await connect(url, resolved.literal, resolved.addresses)
      const location = response.headers.get("location")
      if (REDIRECT_STATUS.includes(response.status) && location !== null) {
        void response.body?.cancel().catch(() => {})
        let next: URL | undefined
        try {
          next = new URL(location, url)
        } catch {}
        if (next === undefined) return refuse(502, "remote source redirected to an invalid URL")
        if (redirects === REDIRECTS) return refuse(502, `remote source redirected more than ${REDIRECTS} times`)
        if (!env.allowed(next)) return refuse(403, `remote redirect to ${next.hostname} is not allowed`)
        url = next
        continue
      }
      if (!response.ok) {
        void response.body?.cancel().catch(() => {})
        return refuse(502, `remote source answered ${response.status}`)
      }
      const etag = response.headers.get("etag")
      const bytes = await readBody(response)
      if (isRefusal(bytes)) return bytes
      return etag !== null && STRONG_ETAG.test(etag) ? { bytes, etag } : { bytes }
    }
  } catch {
    return failed()
  } finally {
    clearTimeout(timer)
  }
}
