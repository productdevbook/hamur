import { $fetch } from "hamur/app"

export interface WebAuthnOptions {
  registerEndpoint: string
  authenticateEndpoint: string
}

export interface WebAuthnUser {
  userName: string
  displayName?: string
}

/** What every adapter's `useWebAuthn` calls; `isSupported` is the adapter's own reactive value. */
export interface WebAuthnCalls {
  register(user: WebAuthnUser): Promise<unknown>
  authenticate(userName?: string): Promise<unknown>
}

type Json = Record<string, any>

interface Statics {
  parseCreationOptionsFromJSON?(json: Json): unknown
  parseRequestOptionsFromJSON?(json: Json): unknown
}

export interface WebAuthnEnv {
  post(url: string, body: unknown): Promise<unknown>
  credentials: {
    create(options: { publicKey: unknown }): Promise<unknown>
    get(options: { publicKey: unknown }): Promise<unknown>
  }
  PublicKeyCredential?: Statics
}

/** A secure context that has `PublicKeyCredential`. */
export function webAuthnSupported(): boolean {
  return typeof window !== "undefined" && window.isSecureContext === true && typeof PublicKeyCredential === "function"
}

export function toBase64Url(bytes: ArrayBuffer | ArrayBufferView): string {
  const view = ArrayBuffer.isView(bytes)
    ? new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    : new Uint8Array(bytes)
  let text = ""
  for (const byte of view) text += String.fromCharCode(byte)
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}

export function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const base64 = text.replace(/-/g, "+").replace(/_/g, "/")
  const binary = atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4))
  const bytes = new Uint8Array(binary.length)
  for (let at = 0; at < binary.length; at++) bytes[at] = binary.charCodeAt(at)
  return bytes
}

const withIds = (list: unknown): unknown =>
  Array.isArray(list) ? list.map((entry: Json) => ({ ...entry, id: fromBase64Url(entry.id) })) : list

/** `PublicKeyCredential.parseCreationOptionsFromJSON` where the browser has it, else the same conversion of `challenge`, `user.id` and the excluded ids. */
function creationOptions(json: Json, statics: Statics | undefined): unknown {
  if (typeof statics?.parseCreationOptionsFromJSON === "function") return statics.parseCreationOptionsFromJSON(json)
  return {
    ...json,
    challenge: fromBase64Url(json.challenge),
    user: { ...json.user, id: fromBase64Url(json.user.id) },
    excludeCredentials: withIds(json.excludeCredentials),
  }
}

/** `PublicKeyCredential.parseRequestOptionsFromJSON` where the browser has it, else the same conversion of `challenge` and the allowed ids. */
function requestOptions(json: Json, statics: Statics | undefined): unknown {
  if (typeof statics?.parseRequestOptionsFromJSON === "function") return statics.parseRequestOptionsFromJSON(json)
  return { ...json, challenge: fromBase64Url(json.challenge), allowCredentials: withIds(json.allowCredentials) }
}

/** `credential.toJSON()` where the browser has it, else its fields in base64url, the shape `PublicKeyCredential.toJSON()` gives. */
function credentialJSON(credential: Json): unknown {
  if (typeof credential.toJSON === "function") return credential.toJSON()
  const response = credential.response as Json
  const fields: Json = { clientDataJSON: toBase64Url(response.clientDataJSON) }
  if (response.attestationObject) {
    fields.attestationObject = toBase64Url(response.attestationObject)
    if (typeof response.getTransports === "function") fields.transports = response.getTransports()
  } else {
    fields.authenticatorData = toBase64Url(response.authenticatorData)
    fields.signature = toBase64Url(response.signature)
    if (response.userHandle) fields.userHandle = toBase64Url(response.userHandle)
  }
  return {
    id: credential.id,
    rawId: toBase64Url(credential.rawId),
    type: credential.type,
    ...(credential.authenticatorAttachment ? { authenticatorAttachment: credential.authenticatorAttachment } : {}),
    response: fields,
    clientExtensionResults:
      typeof credential.getClientExtensionResults === "function" ? credential.getClientExtensionResults() : {},
  }
}

const browserEnv = (): WebAuthnEnv => ({
  post: (url, body) => $fetch(url, { method: "POST", body }),
  credentials: navigator.credentials as unknown as WebAuthnEnv["credentials"],
  PublicKeyCredential: PublicKeyCredential as unknown as Statics,
})

/** The two steps of `webAuthnRegister` and `webAuthnAuthenticate`, `options` then `verify`. A refused step rejects with the `FetchError` of its answer. */
export function webAuthn(options: WebAuthnOptions, env?: WebAuthnEnv): WebAuthnCalls {
  const use = (): WebAuthnEnv => (env ??= browserEnv())
  return {
    async register(user) {
      const { post, credentials, PublicKeyCredential } = use()
      const json = (await post(options.registerEndpoint, { step: "options", user })) as Json
      const credential = await credentials.create({ publicKey: creationOptions(json, PublicKeyCredential) })
      if (!credential) throw new Error("WebAuthn registration returned no credential")
      return post(options.registerEndpoint, { step: "verify", response: credentialJSON(credential as Json) })
    },
    async authenticate(userName) {
      const { post, credentials, PublicKeyCredential } = use()
      const json = (await post(options.authenticateEndpoint, {
        step: "options",
        ...(userName === undefined ? {} : { user: { userName } }),
      })) as Json
      const credential = await credentials.get({ publicKey: requestOptions(json, PublicKeyCredential) })
      if (!credential) throw new Error("WebAuthn sign-in returned no credential")
      return post(options.authenticateEndpoint, { step: "verify", response: credentialJSON(credential as Json) })
    },
  }
}
