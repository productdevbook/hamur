import type { LookupAddress } from "node:dns"
import type { RequestOptions } from "node:https"
import type { LookupFunction } from "node:net"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2166 } from "../shared/diagnostics/server/HAMUR_E2166.ts"
import { privateAddress } from "../server/private-address.ts"

type Resolve = (host: string) => Promise<LookupAddress[]>
type Send = (url: URL, init: RequestInit, address: LookupAddress) => Promise<Response>

/** The first address of `host`, after no address it resolves to is a `privateAddress`. */
export function createHostCheck(resolve: Resolve): (host: string) => Promise<LookupAddress> {
  return async (host) => {
    const addresses = await resolve(host)
    if (!addresses.length) throw new DiagnosticError(HAMUR_E2166, { to: "no address" })
    const blocked = addresses.find(({ address }) => privateAddress(address))
    if (blocked)
      throw new DiagnosticError(HAMUR_E2166, { to: `${blocked.address}, a private, loopback or link-local address` })
    return addresses[0]!
  }
}

/** `node:https` options that connect to `address` while SNI, the certificate check and `Host` keep the URL's name. */
function nodeRequestOptions(url: URL, init: RequestInit, address: LookupAddress): RequestOptions {
  const pinned: LookupFunction = (_host, options, callback) => {
    if (options.all) callback(null, [address])
    else callback(null, address.address, address.family)
  }
  return {
    host: url.hostname,
    servername: url.hostname,
    port: url.port ? Number(url.port) : 443,
    path: `${url.pathname}${url.search}`,
    method: init.method ?? "GET",
    headers: {
      ...Object.fromEntries(new Headers(init.headers)),
      ...(typeof init.body === "string" ? { "content-length": String(Buffer.byteLength(init.body)) } : {}),
    },
    lookup: pinned,
    ...(init.signal ? { signal: init.signal } : {}),
  }
}

export function nodeSend(url: URL, init: RequestInit, address: LookupAddress): Promise<Response> {
  const { request } = process.getBuiltinModule("node:https")
  return new Promise((resolve, reject) => {
    const sent = request(nodeRequestOptions(url, init, address), (answer) => {
      const headers = new Headers()
      for (const [name, value] of Object.entries(answer.headers))
        for (const entry of Array.isArray(value) ? value : value === undefined ? [] : [value])
          headers.append(name, entry)
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          let done = false
          const finish = (error?: Error) => {
            if (done) return
            done = true
            if (error) controller.error(error)
            else controller.close()
          }
          answer.on("data", (chunk: Buffer) => controller.enqueue(new Uint8Array(chunk)))
          answer.on("end", () => finish())
          answer.on("error", (error) => finish(error))
          answer.on("close", () => finish(answer.complete ? undefined : new Error("the answer ended early")))
        },
        cancel() {
          answer.destroy()
        },
      })
      const status = answer.statusCode ?? 502
      resolve(new Response(status === 204 || status === 304 ? null : body, { status, headers }))
    })
    sent.on("error", reject)
    if (typeof init.body === "string") sent.write(init.body)
    sent.end()
  })
}

/** Bun's `fetch` to the address itself, with `tls.serverName` for SNI and the certificate check, and the `Host` header. */
export function bunSend(url: URL, init: RequestInit, address: LookupAddress): Promise<Response> {
  const pinned = new URL(url)
  pinned.hostname = address.family === 6 ? `[${address.address}]` : address.address
  const headers = new Headers(init.headers)
  headers.set("host", url.host)
  return fetch(pinned, { ...init, headers, tls: { serverName: url.hostname } })
}

const runsOnBun = (): boolean => typeof (globalThis as { Bun?: unknown }).Bun !== "undefined"

/** `promise`, or the signal's reason once it aborts: a DNS lookup takes no signal. */
function untilAborted<T>(promise: Promise<T>, signal: AbortSignal | null | undefined): Promise<T> {
  if (!signal) return promise
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason)
    if (signal.aborted) abort()
    else signal.addEventListener("abort", abort, { once: true })
    void promise.then(resolve, reject).then(() => signal.removeEventListener("abort", abort))
  })
}

/** A fetch that resolves the host once, refuses it on a blocked address, and connects to the address it checked; `init.signal` bounds the lookup too. */
export function createHostFetch(
  resolve: Resolve,
  send: Send = (url, init, address) => (runsOnBun() ? bunSend : nodeSend)(url, init, address),
): (url: string, init: RequestInit) => Promise<Response> {
  const check = createHostCheck(resolve)
  return async (url, init) => {
    const target = new URL(url)
    return send(target, init, await untilAborted(check(target.hostname), init.signal))
  }
}

/** `createHostFetch` over the platform's resolver, its `node:` modules looked up at run time as a Workers bundle imports none; `undefined` where there is no resolver. */
export function pinnedFetch(): ((url: string, init: RequestInit) => Promise<Response>) | undefined {
  // nodejs_compat gives Workers the module without a working lookup
  if (globalThis.navigator?.userAgent === "Cloudflare-Workers") return undefined
  const dns = globalThis.process?.getBuiltinModule?.("node:dns/promises")
  return dns && createHostFetch((host) => dns.lookup(host, { all: true }))
}
