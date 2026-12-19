import { createError } from "hamur/server"

/** Milliseconds the resolver has to answer. */
const TIMEOUT = 5_000
/** The type of a TXT record (RFC 1035 §3.2.2). */
const TXT = 16
/** The response code of a name that does not exist (RFC 1035 §4.1.1). */
const NXDOMAIN = 3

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

/** `fetch`, as the resolver is asked. */
export type DnsFetch = (url: string, init: RequestInit) => Promise<Response>

const nameOf = (name: string) => name.toLowerCase().replace(/\.$/, "")

/**
 * The text of a TXT record as `application/dns-json` gives it: quoted strings (RFC 1035 §5.1), which one record may hold many of, or
 * the text bare; `undefined` for what is neither, and for a `\DDD` that is no byte.
 */
function textOf(data: unknown): string | undefined {
  if (typeof data !== "string") return undefined
  if (!data.includes('"')) return data
  if (!/^\s*(?:"(?:[^"\\]|\\(?:[01]\d\d|2[0-4]\d|25[0-5]|\D))*"\s*)+$/.test(data)) return undefined
  return [...data.matchAll(/"((?:[^"\\]|\\.)*)"/gs)]
    .map((match) =>
      match[1]!.replace(/\\(\d{3}|.)/gs, (_, held: string) =>
        held.length === 3 ? String.fromCharCode(Number(held)) : held,
      ),
    )
    .join("")
}

/**
 * The TXT records of `name` itself, not of a name it is an alias of, asked of `resolver`, a DNS-over-HTTPS URL that answers
 * `application/dns-json`; none for a name that does not exist. Rejects when the resolver does not answer, answers another failure,
 * gives a part of the records or one that cannot be read, so a record that is not listed is not there.
 */
export async function txtRecords(resolver: string, name: string, fetcher: DnsFetch): Promise<string[]> {
  const url = new URL(resolver)
  url.searchParams.set("name", name)
  url.searchParams.set("type", "TXT")
  const response = await fetcher(url.href, {
    headers: { accept: "application/dns-json" },
    redirect: "manual",
    signal: AbortSignal.timeout(TIMEOUT),
  })
  const refuse = (message: string) => createError({ status: 502, message: `the resolver answered ${message}` })
  if (!response.ok) {
    await response.body?.cancel()
    throw refuse(String(response.status))
  }
  const {
    Status: status,
    TC: truncated,
    Answer: answers = [],
  } = (await response.json()) as { Status?: unknown; TC?: unknown; Answer?: unknown }
  if (status !== 0 && status !== NXDOMAIN) throw refuse(`DNS status ${String(status)}`)
  if (truncated !== undefined && truncated !== false) throw refuse("only a part of the records")
  if (!Array.isArray(answers)) throw refuse("no list of records")
  const records = answers.flatMap((record: unknown) => {
    const { name: owner, type, data } = Object(record) as { name?: unknown; type?: unknown; data?: unknown }
    if (typeof owner !== "string" || typeof type !== "number") throw refuse("a record that cannot be read")
    if (type !== TXT || nameOf(owner) !== name) return []
    const text = textOf(data)
    if (text === undefined) throw refuse("a TXT record that cannot be read")
    return text
  })
  if (status === NXDOMAIN && records.length > 0) throw refuse("records of a name that does not exist")
  return records
}
