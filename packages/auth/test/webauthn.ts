import { fromBase64Url, toBase64Url } from "../../hamur/src/server/crypto/base64url.ts"

/**
 * A test-side WebAuthn authenticator: real keys from `crypto.subtle`, and the attestation objects, authenticator data and
 * signatures an authenticator would send, assembled by hand (WebAuthn L3 §6). It writes the fixtures of
 * `fixtures/webauthn/` (`generate.ts`) and drives the live flows of the tests. Nothing here comes from a browser.
 */

export type Algorithm = -7 | -8 | -19 | -257

export const FLAGS = { UP: 0x01, UV: 0x04, BE: 0x08, BS: 0x10, AT: 0x40, ED: 0x80 } as const

type Item = number | string | boolean | null | Uint8Array | Item[] | Map<Item, Item>

const utf8 = new TextEncoder()

export function concat(...parts: Array<Uint8Array | number[]>): Uint8Array<ArrayBuffer> {
  const joined = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
  let at = 0
  for (const part of parts) {
    joined.set(part, at)
    at += part.length
  }
  return joined
}

/** Definite-length CBOR of the items an authenticator sends; numbers are integers. */
export function encodeCBOR(value: Item): Uint8Array<ArrayBuffer> {
  const out: number[] = []
  const head = (major: number, n: number) => {
    if (n < 24) out.push((major << 5) | n)
    else if (n < 0x100) out.push((major << 5) | 24, n)
    else if (n < 0x10000) out.push((major << 5) | 25, n >> 8, n & 0xff)
    else out.push((major << 5) | 26, (n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff)
  }
  const put = (item: Item) => {
    if (typeof item === "number") {
      if (!Number.isInteger(item)) throw new TypeError("encodeCBOR writes integers only")
      if (item >= 0) head(0, item)
      else head(1, -1 - item)
    } else if (typeof item === "string") {
      const bytes = utf8.encode(item)
      head(3, bytes.length)
      out.push(...bytes)
    } else if (item instanceof Uint8Array) {
      head(2, item.length)
      out.push(...item)
    } else if (Array.isArray(item)) {
      head(4, item.length)
      item.forEach(put)
    } else if (item instanceof Map) {
      head(5, item.size)
      for (const [key, entry] of item) {
        put(key)
        put(entry)
      }
    } else out.push(item === null ? 0xf6 : item ? 0xf5 : 0xf4)
  }
  put(value)
  return Uint8Array.from(out)
}

export const sha256 = async (bytes: Uint8Array<ArrayBuffer>) =>
  new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))
const u16 = (n: number) => [n >> 8, n & 0xff]
const u32 = (n: number) => [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff]
const bytes = (text: string) => fromBase64Url(text)!

export interface TestAuthenticator {
  algorithm: Algorithm
  privateKey: CryptoKey
  /** The public key as COSE, as it goes into authenticator data. */
  cose: Map<Item, Item>
  /** The public key as `coseToJWK` gives it, as the app stores it. */
  jwk: JsonWebKey
  credentialId: Uint8Array<ArrayBuffer>
  counter: number
}

export async function createAuthenticator(
  algorithm: Algorithm,
  options: { counter?: number; credentialId?: Uint8Array<ArrayBuffer> } = {},
): Promise<TestAuthenticator> {
  const params =
    algorithm === -7
      ? { name: "ECDSA", namedCurve: "P-256" }
      : algorithm === -257
        ? { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }
        : { name: "Ed25519" }
  const pair = (await crypto.subtle.generateKey(params, true, ["sign", "verify"])) as CryptoKeyPair
  const exported = await crypto.subtle.exportKey("jwk", pair.publicKey)
  let cose: Map<Item, Item>
  let jwk: JsonWebKey
  if (algorithm === -7) {
    cose = new Map<Item, Item>([
      [1, 2],
      [3, -7],
      [-1, 1],
      [-2, bytes(exported.x!)],
      [-3, bytes(exported.y!)],
    ])
    jwk = { kty: "EC", crv: "P-256", x: exported.x!, y: exported.y! }
  } else if (algorithm === -257) {
    cose = new Map<Item, Item>([
      [1, 3],
      [3, -257],
      [-1, bytes(exported.n!)],
      [-2, bytes(exported.e!)],
    ])
    jwk = { kty: "RSA", n: exported.n!, e: exported.e! }
  } else {
    cose = new Map<Item, Item>([
      [1, 1],
      [3, algorithm],
      [-1, 6],
      [-2, bytes(exported.x!)],
    ])
    jwk = { kty: "OKP", crv: "Ed25519", x: exported.x! }
  }
  return {
    algorithm,
    privateKey: pair.privateKey,
    cose,
    jwk,
    credentialId: options.credentialId ?? crypto.getRandomValues(new Uint8Array(16)),
    counter: options.counter ?? 0,
  }
}

/** ES256's raw `r || s` as the ASN.1 DER an authenticator sends. */
export function rawToDer(raw: Uint8Array): Uint8Array<ArrayBuffer> {
  const integer = (part: Uint8Array) => {
    let start = 0
    while (start < part.length - 1 && part[start] === 0) start++
    const trimmed = [...part.subarray(start)]
    const value = trimmed[0]! & 0x80 ? [0, ...trimmed] : trimmed
    return [0x02, value.length, ...value]
  }
  const body = [...integer(raw.subarray(0, 32)), ...integer(raw.subarray(32))]
  return Uint8Array.from([0x30, body.length, ...body])
}

export async function sign(
  authenticator: TestAuthenticator,
  data: Uint8Array<ArrayBuffer>,
): Promise<Uint8Array<ArrayBuffer>> {
  if (authenticator.algorithm === -7)
    return rawToDer(
      new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, authenticator.privateKey, data)),
    )
  const name = authenticator.algorithm === -257 ? "RSASSA-PKCS1-v1_5" : "Ed25519"
  return new Uint8Array(await crypto.subtle.sign({ name }, authenticator.privateKey, data))
}

export interface Ceremony {
  rpID: string
  origin: string
  challenge: string
  /** Default UP and UV. */
  flags?: number
  /** Fields that replace or join `{ type, challenge, origin, crossOrigin: false }` in `clientDataJSON`. */
  clientData?: Record<string, unknown>
}

export interface RegistrationResponse {
  id: string
  rawId: string
  type: "public-key"
  response: { clientDataJSON: string; attestationObject: string; transports: string[] }
  authenticatorAttachment: "platform"
  clientExtensionResults: Record<string, never>
}

export interface AuthenticationResponse {
  id: string
  rawId: string
  type: "public-key"
  response: { clientDataJSON: string; authenticatorData: string; signature: string; userHandle?: string | null }
  authenticatorAttachment: "platform"
  clientExtensionResults: Record<string, never>
}

const clientDataOf = (type: string, ceremony: Ceremony) =>
  utf8.encode(
    JSON.stringify({
      type,
      challenge: ceremony.challenge,
      origin: ceremony.origin,
      crossOrigin: false,
      ...ceremony.clientData,
    }),
  )

/** `navigator.credentials.create()` as `toJSON()` gives it: `fmt` `none`, or `packed` self attestation signed with the credential key. */
export async function register(
  authenticator: TestAuthenticator,
  ceremony: Ceremony & { fmt?: "none" | "packed" },
): Promise<RegistrationResponse> {
  const flags = (ceremony.flags ?? FLAGS.UP | FLAGS.UV) | FLAGS.AT
  const id = authenticator.credentialId
  const authData = concat(
    await sha256(utf8.encode(ceremony.rpID)),
    [flags],
    u32(authenticator.counter),
    new Uint8Array(16),
    u16(id.length),
    id,
    encodeCBOR(authenticator.cose),
  )
  const clientDataJSON = clientDataOf("webauthn.create", ceremony)
  const fmt = ceremony.fmt ?? "none"
  const statement =
    fmt === "packed"
      ? new Map<Item, Item>([
          ["alg", authenticator.algorithm],
          ["sig", await sign(authenticator, concat(authData, await sha256(clientDataJSON)))],
        ])
      : new Map<Item, Item>()
  const attestationObject = encodeCBOR(
    new Map<Item, Item>([
      ["fmt", fmt],
      ["attStmt", statement],
      ["authData", authData],
    ]),
  )
  return {
    id: toBase64Url(id),
    rawId: toBase64Url(id),
    type: "public-key",
    response: {
      clientDataJSON: toBase64Url(clientDataJSON),
      attestationObject: toBase64Url(attestationObject),
      transports: ["internal"],
    },
    authenticatorAttachment: "platform",
    clientExtensionResults: {},
  }
}

/** `navigator.credentials.get()` as `toJSON()` gives it, with the authenticator's current counter; `userHandle` `undefined` leaves it out. */
export async function authenticate(
  authenticator: TestAuthenticator,
  ceremony: Ceremony & { userHandle?: string | null },
): Promise<AuthenticationResponse> {
  const flags = ceremony.flags ?? FLAGS.UP | FLAGS.UV
  const authData = concat(await sha256(utf8.encode(ceremony.rpID)), [flags], u32(authenticator.counter))
  const clientDataJSON = clientDataOf("webauthn.get", ceremony)
  const signature = await sign(authenticator, concat(authData, await sha256(clientDataJSON)))
  const id = toBase64Url(authenticator.credentialId)
  return {
    id,
    rawId: id,
    type: "public-key",
    response: {
      clientDataJSON: toBase64Url(clientDataJSON),
      authenticatorData: toBase64Url(authData),
      signature: toBase64Url(signature),
      ...(ceremony.userHandle === undefined ? {} : { userHandle: ceremony.userHandle }),
    },
    authenticatorAttachment: "platform",
    clientExtensionResults: {},
  }
}
