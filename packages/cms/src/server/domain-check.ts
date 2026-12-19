import type { HamurEvent } from "hamur/server"
import { sourceAnswers } from "hamur/server/internal"

/** Below `app.baseURL`: what a TLS terminator asks before it requests a certificate for a host. */
export const DOMAIN_CHECK = "/_hamur/cms/domains/check"

const answer = (status: 200 | 404) => new Response(null, { status, headers: { "cache-control": "no-store" } })

const HOST = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/

/**
 * A host as `cms_domains` holds it, in lower case, an IDN as punycode and without the dot at its end; `undefined` for what is no
 * host name of two labels or more.
 */
export function domainOf(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > 1_000 || /[\s:*/\\@?#[\]%]/.test(value)) return undefined
  let host: string
  try {
    host = new URL(`http://${value}`).hostname.replace(/\.$/, "")
  } catch {
    return undefined
  }
  return HOST.test(host) ? host : undefined
}

/** The last labels the public DNS never holds (RFC 2606 §2, RFC 6761, RFC 6762, RFC 7686, RFC 9476 and ICANN's `.internal`). */
const PRIVATE_LABELS = ["alt", "arpa", "example", "internal", "invalid", "local", "localhost", "onion", "test"]

/** The last label of `host` when no public domain ends with it. */
export function privateLabel(host: string): string | undefined {
  const last = host.slice(host.lastIndexOf(".") + 1).toLowerCase()
  return PRIVATE_LABELS.includes(last) ? last : undefined
}

/**
 * `GET /_hamur/cms/domains/check?domain=<host>`: 200 for a verified domain of a site, else 404, with no body and no reason. The
 * tenant source is asked, whose answers and misses are kept, bounded and shared as those of requests are.
 */
export async function answerDomainCheck(event: HamurEvent): Promise<Response> {
  const { method } = event.request
  const host = domainOf(event.url.searchParams.get("domain"))
  if ((method !== "GET" && method !== "HEAD") || host === undefined) return answer(404)
  return answer((await sourceAnswers(host).catch(() => false)) ? 200 : 404)
}
