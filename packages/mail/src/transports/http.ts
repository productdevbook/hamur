import { readSecret } from "hamur/server/internal"
import { quotedName } from "../address.ts"
import { UNCONFIRMED } from "../smtp/client.ts"
import { UnconfirmedError, type OutgoingMail } from "../transport.ts"
import type { ParsedAddress } from "../types.ts"

/** What a test changes: `endpoint` replaces the provider's origin. */
export interface HttpDeps {
  fetch?: typeof fetch
  endpoint?: string
  timeout?: number
}

export const TIMEOUT = 30_000
const MAX_ERROR = 500
const NEVER_SENT = new Set(["ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN"])
const CONTROLS = /[\x00-\x1f\x7f]+/g
const encoder = new TextEncoder()

export const secret = (value: unknown, option: string): string => readSecret(value, `mail.transport.${option}`)

export const address = (parsed: ParsedAddress): string =>
  parsed.name ? `${quotedName(parsed.name)} <${parsed.address}>` : parsed.address

export function base64(bytes: Uint8Array): string {
  let text = ""
  for (let at = 0; at < bytes.length; at += 0x2000) text += String.fromCharCode(...bytes.subarray(at, at + 0x2000))
  return btoa(text)
}

export const base64Text = (text: string): string => base64(encoder.encode(text))

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/** The provider's text without the secrets and addresses it repeats, controls as spaces, at most 500 characters. */
export function shown(text: string, hidden: string[]): string {
  const values = hidden.filter(Boolean).sort((a, b) => b.length - a.length)
  const clean = values.length ? text.replace(new RegExp(values.map(escape).join("|"), "gi"), "…") : text
  return clean.replace(CONTROLS, " ").trim().slice(0, MAX_ERROR)
}

export const recipients = (mail: OutgoingMail): string[] => [...mail.envelope.to, mail.envelope.from]

/**
 * One POST. A rejection of `fetch` (timeout, reset, no answer) may come after the provider took the message, so it is the
 * `UNCONFIRMED` failure, unless no connection was made; a non-2xx answer is a refusal with its status and the start of its body.
 * A 5xx other than 503 may come from a gateway or a server that failed after the provider took the message.
 */
export async function post(
  url: string,
  init: { headers: HeadersInit; body: BodyInit },
  hidden: string[],
  deps: HttpDeps,
): Promise<void> {
  const signal = AbortSignal.timeout(deps.timeout ?? TIMEOUT)
  let response: Response
  try {
    response = await (deps.fetch ?? fetch)(url, { method: "POST", redirect: "manual", signal, ...init })
  } catch (cause) {
    const { code = (cause as { cause?: { code?: string } }).cause?.code } = cause as { code?: unknown }
    if (typeof code === "string" && NEVER_SENT.has(code))
      throw new Error(`cannot connect to the provider (${code})`, { cause })
    throw new UnconfirmedError(UNCONFIRMED, { cause })
  }
  if (response.ok) {
    await response.body?.cancel().catch(() => undefined)
    return
  }
  const body = await response.text().catch(() => "")
  const text = shown(body, hidden)
  const message = text ? `HTTP ${response.status}: ${text}` : `HTTP ${response.status}`
  throw response.status >= 500 && response.status !== 503 ? new UnconfirmedError(message) : new Error(message)
}

export const origin = (deps: HttpDeps, provider: string): string => (deps.endpoint ?? provider).replace(/\/+$/, "")
