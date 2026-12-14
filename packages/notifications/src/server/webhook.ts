import { pinnedFetch, readSecret, reasonPhrase, urlProblem, DiagnosticError } from "hamur/server/internal"
import type { WebhookTarget } from "../types.ts"
import { HAMUR_E6815 } from "../diagnostics/HAMUR_E6815.ts"
import { HAMUR_E6816 } from "../diagnostics/HAMUR_E6816.ts"

const TIMEOUT = 10_000
const PREFIX = "whsec_"
const encoder = new TextEncoder()

type Send = (url: string, init: RequestInit) => Promise<Response>

function keyOf(secret: string): Uint8Array<ArrayBuffer> {
  try {
    const bytes = secret.startsWith(PREFIX) ? atob(secret.slice(PREFIX.length)) : ""
    if (bytes !== "") return Uint8Array.from(bytes, (char) => char.charCodeAt(0))
  } catch {}
  throw new DiagnosticError(HAMUR_E6815, {
    text: "the webhook secret must be whsec_ followed by the base64 of the key",
  })
}

/** The `webhook-signature` of Standard Webhooks: HMAC-SHA256 of `<id>.<timestamp>.<body>`. */
export async function signWebhook(secret: string, id: string, timestamp: number, body: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", keyOf(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"])
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(`${id}.${timestamp}.${body}`))
  return `v1,${btoa(String.fromCharCode(...new Uint8Array(signature)))}`
}

/** Why a request got no answer, without the URL, which may hold a token. */
function reasonOf(error: unknown): string {
  const {
    name,
    message,
    code = (error as { cause?: { code?: unknown } }).cause?.code,
  } = error as {
    name?: string
    message?: string
    code?: unknown
  }
  if (name === "TimeoutError" || name === "AbortError") return `no answer in ${TIMEOUT / 1000} s`
  if (typeof code === "string") return `the request failed (${code})`
  return message && !message.includes("://") ? message : "the request failed"
}

/** One signed `POST`, through the guarded fetch. Every non-2xx answer fails, a redirect included; the body of an answer is not read. */
export async function postWebhook(
  target: WebhookTarget,
  id: string,
  body: string,
  { send = pinnedFetch() ?? fetch, now = Date.now }: { send?: Send; now?: () => number } = {},
): Promise<void> {
  const problem = urlProblem(target.url)
  if (problem !== undefined) throw new DiagnosticError(HAMUR_E6816, { text: `the webhook URL is refused: ${problem}` })
  const timestamp = Math.floor(now() / 1000)
  const signature = await signWebhook(readSecret(target.secret, "the webhook channel's secret"), id, timestamp, body)
  let response: Response
  try {
    response = await send(target.url, {
      method: "POST",
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT),
      headers: {
        "content-type": "application/json",
        "webhook-id": id,
        "webhook-timestamp": String(timestamp),
        "webhook-signature": signature,
      },
      body,
    })
  } catch (error) {
    throw new Error(reasonOf(error))
  }
  await response.body?.cancel().catch(() => undefined)
  if (!response.ok) throw new Error(`${response.status} ${reasonPhrase(response.status)}`.trim())
}
