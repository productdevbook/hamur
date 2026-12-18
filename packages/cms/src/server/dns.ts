import { createError } from "hamur/server"

/** Milliseconds the resolver has to answer. */
const TIMEOUT = 5_000
/** The type of a TXT record (RFC 1035 §3.2.2). */
const TXT = 16
/** The response code of a name that does not exist (RFC 1035 §4.1.1). */
const NXDOMAIN = 3

/** `fetch`, as the resolver is asked. */
export type DnsFetch = (url: string, init: RequestInit) => Promise<Response>

const nameOf = (name: unknown) => String(name).toLowerCase().replace(/\.$/, "")

/** The text of a TXT record as `application/dns-json` gives it: quoted strings, which one record may hold many of, or the text bare. */
function textOf(data: unknown): string {
  const text = String(data)
  const strings = [...text.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((match) => match[1]!)
  return strings.length ? strings.join("") : text
}

/**
 * The TXT records of `name` itself, not of a name it is an alias of, asked of `resolver`, a DNS-over-HTTPS URL that answers
 * `application/dns-json`; none for a name that does not exist. Rejects when the resolver does not answer, answers another failure or
 * gives a part of the records, so a record that is not listed is not there.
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
  if (truncated === true) throw refuse("only a part of the records")
  if (!Array.isArray(answers)) throw refuse("no list of records")
  return answers
    .filter((record: { name?: unknown; type?: unknown } | null) => record?.type === TXT && nameOf(record.name) === name)
    .map((record: { data?: unknown }) => textOf(record.data))
}
