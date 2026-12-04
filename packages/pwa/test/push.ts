import { fromBase64Url, toBase64Url } from "hamur/server/internal"

/** RFC 8291 §5 and Appendix A. */
export const RFC = {
  plaintext: "When I grow up, I want to be a watermelon",
  auth: "BTBZMqHH6r4Tts7J_aSIgg",
  receiver: {
    privateKey: "q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94",
    publicKey: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
  },
  sender: {
    privateKey: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw",
    publicKey: "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8",
  },
  salt: "DGv6ra1nlYgDCS1FRnbzlw",
  body: "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
  endpoint: "https://push.example.net/push/JzLQ3raZJfFBR0aqvOMsLrt54w4rJUsV",
} as const

export const SUBSCRIPTION = { endpoint: RFC.endpoint, keys: { p256dh: RFC.receiver.publicKey, auth: RFC.auth } }

const ECDH = { name: "ECDH", namedCurve: "P-256" } as const
const encoder = new TextEncoder()
const decoder = new TextDecoder()

export const bytes = (text: string): Uint8Array<ArrayBuffer> => fromBase64Url(text)!

/** The ECDH private key of a P-256 pair given as the base64url scalar and uncompressed point. */
export function ecdhPrivateKey(privateKey: string, publicKey: string): Promise<CryptoKey> {
  const point = bytes(publicKey)
  const jwk = {
    kty: "EC",
    crv: "P-256",
    d: privateKey,
    x: toBase64Url(point.subarray(1, 33)),
    y: toBase64Url(point.subarray(33, 65)),
  }
  return crypto.subtle.importKey("jwk", jwk, ECDH, false, ["deriveBits"])
}

async function hmac(key: Uint8Array<ArrayBuffer>, data: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const imported = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"])
  return new Uint8Array(await crypto.subtle.sign("HMAC", imported, data))
}

const join = (...parts: Uint8Array[]): Uint8Array<ArrayBuffer> => {
  const out = new Uint8Array(parts.reduce((total, part) => total + part.length, 0))
  parts.reduce((offset, part) => (out.set(part, offset), offset + part.length), 0)
  return out
}

/** A user agent's receiver, written from the steps of RFC 8291 §3.4 with HMAC-SHA-256 alone, and RFC 8188 §2 for the header and padding. */
export async function decryptPush(
  body: Uint8Array<ArrayBuffer>,
  receiver = RFC.receiver,
  auth: string = RFC.auth,
): Promise<{ plaintext: Uint8Array; text: string; rs: number; keyid: Uint8Array }> {
  const salt = body.slice(0, 16)
  const rs = new DataView(body.buffer, body.byteOffset).getUint32(16)
  const idlen = body[20]!
  const keyid = body.slice(21, 21 + idlen)
  const record = body.slice(21 + idlen)
  if (record.length > rs) throw new Error(`the record is ${record.length} bytes, over rs ${rs}`)
  const sender = await crypto.subtle.importKey("raw", keyid, ECDH, false, [])
  const own = await ecdhPrivateKey(receiver.privateKey, receiver.publicKey)
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: sender }, own, 256))
  const prkKey = await hmac(bytes(auth), secret)
  const keyInfo = join(encoder.encode("WebPush: info"), Uint8Array.of(0), bytes(receiver.publicKey), keyid)
  const ikm = await hmac(prkKey, join(keyInfo, Uint8Array.of(1)))
  const prk = await hmac(salt, ikm)
  const cek = (await hmac(prk, join(encoder.encode("Content-Encoding: aes128gcm"), Uint8Array.of(0, 1)))).slice(0, 16)
  const nonce = (await hmac(prk, join(encoder.encode("Content-Encoding: nonce"), Uint8Array.of(0, 1)))).slice(0, 12)
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["decrypt"])
  const padded = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: nonce }, key, record))
  let end = padded.length - 1
  while (end >= 0 && padded[end] === 0) end--
  if (padded[end] !== 2) throw new Error(`the padding delimiter is ${padded[end]}, not 2`)
  const plaintext = padded.slice(0, end)
  return { plaintext, text: decoder.decode(plaintext), rs, keyid }
}

/** The parts of `Authorization: vapid t=<jwt>, k=<key>` and whether the JWT's ES256 signature verifies with `k` through `crypto.subtle.verify`. */
export async function readVapid(authorization: string | null): Promise<{
  k: string
  header: Record<string, unknown>
  claims: Record<string, unknown>
  signatureBytes: number
  verified: boolean
}> {
  const match = /^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/.exec(authorization ?? "")
  if (!match) throw new Error(`not a vapid authorization: ${authorization}`)
  const [, header, claims, signature, k] = match as unknown as [string, string, string, string, string]
  const key = await crypto.subtle.importKey("raw", bytes(k), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"])
  const verified = await crypto.subtle.verify(
    { name: "ECDSA", hash: "SHA-256" },
    key,
    bytes(signature),
    encoder.encode(`${header}.${claims}`),
  )
  return {
    k,
    header: JSON.parse(decoder.decode(bytes(header))),
    claims: JSON.parse(decoder.decode(bytes(claims))),
    signatureBytes: bytes(signature).length,
    verified,
  }
}

/** A route that runs `sendPush` with a stand-in for `fetch` and answers what it would have sent: the same code on bun, node and workerd, with no network. */
export const PUSH_ROUTES: Record<string, string> = {
  "app/pages/index.ts": `export default () => "home";`,
  "POST /push": `import { sendPush } from "@hamur/pwa/server";
export default async (event) => {
  const { subscription, payload, vapid, status } = await event.request.json();
  const real = globalThis.fetch;
  let sent;
  globalThis.fetch = async (input, init) => {
    sent = new Request(input, init);
    return new Response(null, { status });
  };
  try {
    const result = await sendPush(subscription, payload, { vapid, ttl: 60, urgency: "high", topic: "news" });
    const body = new Uint8Array(await sent.arrayBuffer());
    let binary = "";
    for (const byte of body) binary += String.fromCharCode(byte);
    return Response.json({ result, url: sent.url, method: sent.method, headers: Object.fromEntries(sent.headers), body: btoa(binary) });
  } finally {
    globalThis.fetch = real;
  }
};`,
}

export interface SentPush {
  result: { status: number; gone: boolean }
  url: string
  method: string
  headers: Record<string, string>
  body: string
}

export const pushRequest = (vapid: { subject: string; publicKey: string; privateKey: string }, status: number) =>
  JSON.stringify({ subscription: SUBSCRIPTION, payload: RFC.plaintext, vapid, status })

/** What a `PUSH_ROUTES` answer says, read the way a push service and the user agent would read it. */
export async function readSent(sent: SentPush): Promise<Record<string, unknown>> {
  const body = Uint8Array.from(atob(sent.body), (char) => char.charCodeAt(0))
  const { authorization, ...headers } = sent.headers
  const vapid = await readVapid(authorization ?? null)
  return {
    result: sent.result,
    url: sent.url,
    method: sent.method,
    headers,
    vapid,
    decrypted: (await decryptPush(body)).text,
    bytes: body.length,
  }
}
