/** Polar ends an old secret at once, so a rotation lists the new one beside it. */
const MOST_SECRETS = 8
const MOST_SIGNATURES = 4
const WINDOW = 5 * 60
const PREFIX = "whsec_"

const encoder = new TextEncoder()

function decoded(base64: string): Uint8Array<ArrayBuffer> | undefined {
  try {
    return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))
  } catch {
    return undefined
  }
}

/**
 * The keys of `polar.webhookSecret`, one secret or a comma-separated list. Standard Webhooks writes a key as base64 after
 * `whsec_`; an older secret of Polar and one the owner chose is its own UTF-8 bytes, whatever it starts with.
 */
export function signingKeys(value: string): Uint8Array<ArrayBuffer>[] {
  const secrets = value
    .split(",")
    .map((secret) => secret.trim())
    .filter((secret) => secret !== "" && secret !== PREFIX)
  return secrets.slice(0, MOST_SECRETS).flatMap((secret) => {
    const key = secret.startsWith(PREFIX) ? decoded(secret.slice(PREFIX.length)) : undefined
    return [...(key?.length ? [key] : []), encoder.encode(secret)]
  })
}

const HMAC = { name: "HMAC", hash: "SHA-256" }
const UNSIGNED = "no secret of polar.webhookSecret signed it"

/** Read the body only for plausible headers. Return the signed bytes or the reason for refusal. */
export async function verifyWebhook(
  headers: Headers,
  read: () => Promise<Uint8Array>,
  keys: readonly Uint8Array<ArrayBuffer>[],
  now: () => number,
): Promise<string | Uint8Array> {
  const id = headers.get("webhook-id")
  const timestamp = headers.get("webhook-timestamp") ?? ""
  if (!id || !/^\d{1,12}$/.test(timestamp)) return UNSIGNED
  function checkTime() {
    const age = Math.floor(now() / 1000) - Number(timestamp)
    if (age > WINDOW) return `it is ${age} s old`
    if (age < -WINDOW) return `it is ${-age} s ahead of the server's clock`
  }
  const early = checkTime()
  if (early) return early
  const signatures = (headers.get("webhook-signature") ?? "")
    .split(" ")
    .filter((signature) => signature.startsWith("v1,"))
    .slice(0, MOST_SIGNATURES)
    .flatMap((signature) => decoded(signature.slice("v1,".length)) ?? [])
    .filter((signature) => signature.length === 32)
  if (!signatures.length) return UNSIGNED
  const body = await read()
  const late = checkTime()
  if (late) return late
  const head = encoder.encode(`${id}.${timestamp}.`)
  const signed = new Uint8Array(head.length + body.length)
  signed.set(head)
  signed.set(body, head.length)
  for (const bytes of keys) {
    const key = await crypto.subtle.importKey("raw", bytes, HMAC, false, ["verify"])
    for (const signature of signatures) if (await crypto.subtle.verify(HMAC, key, signature, signed)) return body
  }
  return UNSIGNED
}
