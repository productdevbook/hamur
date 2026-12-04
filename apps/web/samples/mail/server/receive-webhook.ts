const TOLERANCE_SECONDS = 300

const bytesOf = (base64: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))

export async function verifyWebhook(
  secret: string,
  headers: Headers,
  body: string,
  now = Date.now(),
): Promise<boolean> {
  if (!secret.startsWith("whsec_")) throw new TypeError("The secret is whsec_ followed by the base64 of the key")
  const id = headers.get("webhook-id")
  const signatures = headers.get("webhook-signature")
  const timestamp = Number(headers.get("webhook-timestamp"))
  if (!id || !signatures || !Number.isInteger(timestamp)) return false
  if (Math.abs(now / 1000 - timestamp) > TOLERANCE_SECONDS) return false
  const key = await crypto.subtle.importKey(
    "raw",
    bytesOf(secret.slice("whsec_".length)),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  )
  const signed = new TextEncoder().encode(`${id}.${timestamp}.${body}`)
  for (const entry of signatures.split(" ")) {
    if (!entry.startsWith("v1,")) continue
    try {
      if (await crypto.subtle.verify("HMAC", key, bytesOf(entry.slice(3)), signed)) return true
    } catch {}
  }
  return false
}
