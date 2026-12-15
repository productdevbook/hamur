import { DiagnosticError, fromBase64Url, privateAddress, toBase64Url } from "hamur/server/internal"
import { encryptPayload, importPublicKey, MAX_PAYLOAD } from "./encrypt.ts"
import { vapidAuthorization } from "./vapid.ts"
import { HAMUR_E6209 } from "../diagnostics/HAMUR_E6209.ts"
import { HAMUR_E6210 } from "../diagnostics/HAMUR_E6210.ts"
import { HAMUR_E6208 } from "../diagnostics/HAMUR_E6208.ts"
import { HAMUR_E6212 } from "../diagnostics/HAMUR_E6212.ts"
import { HAMUR_E6214 } from "../diagnostics/HAMUR_E6214.ts"

type Urgency = "very-low" | "low" | "normal" | "high"

interface PushSubscriptionData {
  endpoint: string
  keys: { p256dh: string; auth: string }
}

interface SendPushOptions {
  vapid: { subject: string; publicKey: string; privateKey: string }
  ttl?: number
  urgency?: Urgency
  topic?: string
  /** Milliseconds the push service has to answer, default 10000. */
  timeout?: number
  /** Accepts `http:` endpoints and local or private hosts, for a push service in tests. */
  allowInsecureEndpoint?: boolean
}

const URGENCIES: readonly string[] = ["very-low", "low", "normal", "high"]
const MAX_TTL = 2_419_200
const TOPIC = /^[A-Za-z0-9_-]{1,32}$/
const AUTH_BYTES = 16
const PRIVATE_BYTES = 32
const DEFAULT_TIMEOUT = 10_000
const IPV4 = /^\d{1,3}(?:\.\d{1,3}){3}$/

const encoder = new TextEncoder()
const shown = (value: unknown): string =>
  typeof value === "number" ? String(value) : (JSON.stringify(value) ?? String(value))
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null
const bytesOf = (value: unknown) => (typeof value === "string" ? fromBase64Url(value) : undefined)

function subjectOf(subject: unknown): string {
  const url = typeof subject === "string" && URL.canParse(subject) ? new URL(subject) : undefined
  if (!url || !((url.protocol === "mailto:" && url.pathname !== "") || (url.protocol === "https:" && url.host !== "")))
    throw new DiagnosticError(HAMUR_E6212, {
      subject: "vapid.subject",
      expected: "a mailto: or https: URL",
      shown: shown(subject),
    })
  return subject as string
}

/** URL parsing normalises every IPv4 spelling to dotted form, so a literal is caught here without DNS, which Workers lack. */
function localHost(hostname: string): boolean {
  if (hostname === "localhost" || hostname.endsWith(".localhost")) return true
  return (hostname.startsWith("[") || IPV4.test(hostname)) && privateAddress(hostname)
}

function endpointOf(endpoint: unknown, insecure: boolean): URL {
  const url = typeof endpoint === "string" && URL.canParse(endpoint) ? new URL(endpoint) : undefined
  if (insecure) {
    if (!url || (url.protocol !== "https:" && url.protocol !== "http:"))
      throw new DiagnosticError(HAMUR_E6208, { subject: "subscription.endpoint", expected: "an http: or https: URL" })
    return url
  }
  if (!url || url.protocol !== "https:")
    throw new DiagnosticError(HAMUR_E6208, { subject: "subscription.endpoint", expected: "an https: URL" })
  if (localHost(url.hostname)) throw new DiagnosticError(HAMUR_E6214, { hostname: shown(url.hostname) })
  return url
}

const typeOf = (value: unknown): string => (value === null ? "null" : Array.isArray(value) ? "an array" : typeof value)

/** One push message, encrypted with RFC 8291 and signed with RFC 8292 VAPID, posted to the subscription's endpoint. */
export async function sendPush(
  subscription: PushSubscriptionData,
  payload: string | Uint8Array | null,
  options: SendPushOptions,
): Promise<{ status: number; gone: boolean }> {
  const {
    vapid,
    ttl = 86_400,
    urgency = "normal",
    topic,
    timeout = DEFAULT_TIMEOUT,
    allowInsecureEndpoint = false,
  } = options ?? ({} as SendPushOptions)
  const subject = subjectOf(isObject(vapid) ? vapid.subject : undefined)
  const vapidPublic = bytesOf(vapid.publicKey)
  if (!(await importPublicKey(vapidPublic)))
    throw new DiagnosticError(HAMUR_E6208, { subject: "vapid.publicKey", expected: "a base64url P-256 public key" })
  if (bytesOf(vapid.privateKey)?.length !== PRIVATE_BYTES)
    throw new DiagnosticError(HAMUR_E6208, { subject: "vapid.privateKey", expected: "a base64url P-256 private key" })
  const endpoint = endpointOf(
    isObject(subscription) ? subscription.endpoint : undefined,
    allowInsecureEndpoint === true,
  )
  const keys: Record<string, unknown> = isObject(subscription) && isObject(subscription.keys) ? subscription.keys : {}
  const receiverPublic = bytesOf(keys.p256dh)
  const receiverKey = await importPublicKey(receiverPublic)
  if (!receiverKey)
    throw new DiagnosticError(HAMUR_E6208, {
      subject: "subscription.keys.p256dh",
      expected: "a base64url P-256 public key",
    })
  const auth = bytesOf(keys.auth)
  if (auth?.length !== AUTH_BYTES)
    throw new DiagnosticError(HAMUR_E6208, { subject: "subscription.keys.auth", expected: "16 bytes in base64url" })
  if (!Number.isInteger(ttl) || ttl < 0 || ttl > MAX_TTL)
    throw new DiagnosticError(HAMUR_E6212, {
      subject: "ttl",
      expected: `an integer from 0 to ${MAX_TTL}`,
      shown: shown(ttl),
    })
  if (!URGENCIES.includes(urgency))
    throw new DiagnosticError(HAMUR_E6212, {
      subject: "urgency",
      expected: '"very-low", "low", "normal" or "high"',
      shown: shown(urgency),
    })
  if (topic !== undefined && !(typeof topic === "string" && TOPIC.test(topic)))
    throw new DiagnosticError(HAMUR_E6212, {
      subject: "topic",
      expected: "at most 32 characters of A–Z, a–z, 0–9, - and _",
      shown: shown(topic),
    })
  if (!Number.isInteger(timeout) || timeout <= 0)
    throw new DiagnosticError(HAMUR_E6212, {
      subject: "timeout",
      expected: "a positive integer of milliseconds",
      shown: shown(timeout),
    })
  if (!(typeof payload === "string" || payload instanceof Uint8Array || payload === null))
    throw new DiagnosticError(HAMUR_E6212, {
      subject: "payload",
      expected: "a string, a Uint8Array or null",
      shown: typeOf(payload),
    })
  const plaintext = typeof payload === "string" ? encoder.encode(payload) : payload
  if (plaintext && plaintext.length > MAX_PAYLOAD)
    throw new DiagnosticError(HAMUR_E6209, { bytes: plaintext.length, max: MAX_PAYLOAD })

  let authorization: string
  try {
    authorization = await vapidAuthorization(endpoint, subject, vapidPublic!, toBase64Url(bytesOf(vapid.privateKey)!))
  } catch (error) {
    if (error instanceof TypeError || error instanceof DiagnosticError)
      throw new DiagnosticError(HAMUR_E6208, { subject: "vapid.privateKey", expected: "a base64url P-256 private key" })
    throw error
  }
  const headers = new Headers({ authorization, ttl: String(ttl), urgency })
  if (topic !== undefined) headers.set("topic", topic)
  let body: Uint8Array<ArrayBuffer> | undefined
  if (plaintext) {
    body = await encryptPayload(plaintext, { publicKey: receiverPublic!, key: receiverKey, auth })
    headers.set("content-encoding", "aes128gcm")
    headers.set("content-type", "application/octet-stream")
  }
  let response: Response
  try {
    // A push service answers 201; a redirect is reported as its status, never followed with the VAPID token to another host.
    response = await fetch(endpoint, {
      method: "POST",
      headers,
      redirect: "manual",
      signal: AbortSignal.timeout(timeout),
      ...(body ? { body } : {}),
    })
  } catch (error) {
    if ((error as Error)?.name === "TimeoutError") throw new DiagnosticError(HAMUR_E6210, { timeout })
    throw error
  }
  await response.body?.cancel().catch(() => undefined)
  return { status: response.status, gone: response.status === 404 || response.status === 410 }
}
