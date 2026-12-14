/// <reference path="../../env.d.ts" />
import { singleUse } from "#hamur/auth/single-use"
import { webauthn as config } from "#hamur/auth/webauthn"
import {
  createError,
  deleteCookie,
  getCookie,
  getRequestURL,
  readBodyBytes,
  setCookie,
  useStorage,
  type HandlerContext,
  type HamurEvent,
} from "hamur/server"
import {
  fromBase64Url as decodeBase64Url,
  listedRequestHost,
  sealFor,
  storageMountDriver,
  timingSafeEqual,
  toBase64Url,
  unsealFor,
  DiagnosticError,
} from "hamur/server/internal"
import { singleUseProblem, type SingleUseName } from "../../single-use.ts"
import { flowCookie, type FlowCookie } from "../oauth/cookie.ts"
import { appPath } from "../oauth/handler.ts"
import { decodeCBOR } from "./cbor.ts"
import { ALGORITHMS, coseToJWK, importJWK, verifySignature, type WebAuthnAlgorithm } from "./cose.ts"
import { AT, BE, BS, parseAuthenticatorData, readHeader, UP, UV, type AuthenticatorData } from "./data.ts"
import { HAMUR_E5110 } from "../../diagnostics/HAMUR_E5110.ts"
import { HAMUR_E5111 } from "../../diagnostics/HAMUR_E5111.ts"
import { HAMUR_E5112 } from "../../diagnostics/HAMUR_E5112.ts"

export type { WebAuthnAlgorithm } from "./cose.ts"

/** A passkey as the app stores it; `id`, `userHandle` and the JWK members are base64url. */
export interface WebAuthnCredential {
  id: string
  userHandle: string
  publicKey: JsonWebKey
  algorithm: WebAuthnAlgorithm
  counter: number
  transports?: string[]
  backupEligible: boolean
  backedUp: boolean
  userVerified: boolean
}

export type WebAuthnUserVerification = "required" | "preferred" | "discouraged"

export interface WebAuthnUser {
  userName: string
  displayName?: string
}

export interface WebAuthnCredentialDescriptor {
  id: string
  transports?: string[]
}

export interface WebAuthnRegisterOptions {
  /**
   * Decides who may register `userName`, by throwing. For an existing account it must throw unless the request's user session is
   * that account (`requireUserSession(event).user` names it); for a new account it must throw when the name is taken.
   */
  validateUser?(user: WebAuthnUser, event: HamurEvent): unknown
  /** An existing account's user handle (base64url), so every credential of one account has one handle; called only after `validateUser` passed. */
  getUserHandle?(event: HamurEvent, userName: string): Promise<string | undefined>
  /** The account's credentials the authenticator must not register again; called only after `validateUser` passed. */
  excludeCredentials?(event: HamurEvent, userName: string): Promise<WebAuthnCredentialDescriptor[]>
  /** Default `"preferred"`. */
  userVerification?: WebAuthnUserVerification
  onSuccess(
    event: HamurEvent,
    result: { credential: WebAuthnCredential; user: WebAuthnUser & { userHandle: string } },
  ): unknown
}

export interface WebAuthnAuthenticateOptions {
  getCredential(event: HamurEvent, id: string): Promise<WebAuthnCredential | undefined>
  /** The credentials of `userName` to offer; without it, or without a `userName`, the sign-in is discoverable. */
  allowCredentials?(event: HamurEvent, userName: string): Promise<WebAuthnCredentialDescriptor[]>
  /** Default `"preferred"`. */
  userVerification?: WebAuthnUserVerification
  /** `counter` is the new sign counter to store, `backedUp` the credential's backup state now (BS). */
  onSuccess(event: HamurEvent, result: { credential: WebAuthnCredential; counter: number; backedUp: boolean }): unknown
}

type Kind = "register" | "authenticate"

interface Challenge {
  kind: Kind
  route: string
  challenge: string
  id: string
  userName?: string
  displayName?: string
  userHandle?: string
  allow?: string[]
}

interface Party {
  id: string
  name: string
  origins: string[]
}

export const PURPOSE = "hamur-webauthn"
const TTL = 300
const TIMEOUT = 60_000
const MAX_NAME = 256
const MAX_HANDLE = 64
const MAX_CREDENTIAL_ID = 1023
const VERIFICATIONS = ["required", "preferred", "discouraged"]
const TRANSPORTS = ["usb", "nfc", "ble", "smart-card", "hybrid", "internal"]

/** Canonical, non-empty base64url only: the encoding `toBase64Url` gives back, so one value has one spelling. */
function fromBase64Url(text: string): Uint8Array<ArrayBuffer> | undefined {
  const bytes = decodeBase64Url(text)
  return bytes && bytes.length > 0 && toBase64Url(bytes) === text ? bytes : undefined
}

/** The known transport names of `value`, each once. */
function transportsOf(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined
  return TRANSPORTS.filter((name) => value.includes(name))
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
const isName = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.length <= MAX_NAME
const randomText = (size: number) => toBase64Url(crypto.getRandomValues(new Uint8Array(size)))
const sha256 = async (bytes: Uint8Array<ArrayBuffer>) => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))
const concat = (a: Uint8Array, b: Uint8Array) => {
  const joined = new Uint8Array(a.length + b.length)
  joined.set(a)
  joined.set(b, a.length)
  return joined
}

const failed = (check: string) => createError({ status: 400, message: `WebAuthn verification failed: ${check}` })
const invalid = () => createError({ status: 400, message: "Invalid WebAuthn request" })

const isChallenge = (value: unknown, kind: Kind, route: string): value is Challenge =>
  isRecord(value) &&
  value.kind === kind &&
  value.route === route &&
  typeof value.challenge === "string" &&
  typeof value.id === "string"

/** The RP id and the expected origins, from `auth.webauthn`, else from a request host a `server.allowedHosts` list names (any under `hamur dev`). */
function relyingParty(event: HamurEvent): Party {
  const url = getRequestURL(event)
  if (config.rpID !== undefined)
    return {
      id: config.rpID,
      name: config.rpName ?? config.rpID,
      origins: expectedOrigins(config.rpID, config.origins, url, Boolean(import.meta.dev)),
    }
  if (!import.meta.dev && !listedRequestHost(event, url.hostname)) throw failed("origin")
  return { id: url.hostname, name: config.rpName ?? url.hostname, origins: config.origins ?? [url.origin] }
}

/** With `rpID`: `origins`, else `https://<rpID>`; under `hamur dev` also the request's own origin when its host is `rpID` or below it (`http://localhost:3000`). */
export function expectedOrigins(rpID: string, origins: string[] | undefined, url: URL, dev: boolean): string[] {
  const configured = origins ?? [`https://${rpID}`]
  const own = url.hostname === rpID || url.hostname.endsWith(`.${rpID}`)
  return dev && own && !configured.includes(url.origin) ? [...configured, url.origin] : configured
}

let singleUseChecked = false

/** At the first call the `session` mount must give an atomic increment. */
async function checkSingleUse(name: SingleUseName): Promise<void> {
  if (singleUseChecked) return
  const problem = singleUseProblem(DiagnosticError, await storageMountDriver("session"), {
    name,
    preset: singleUse.preset,
    dev: Boolean(import.meta.dev),
  })
  if (problem) throw problem
  singleUseChecked = true
}

async function readStep(event: HamurEvent): Promise<Record<string, unknown>> {
  const bytes = await readBodyBytes(event)
  let body: unknown
  try {
    body = JSON.parse(new TextDecoder().decode(bytes ?? new Uint8Array()))
  } catch {
    throw invalid()
  }
  if (!isRecord(body) || (body.step !== "options" && body.step !== "verify")) throw invalid()
  return body
}

function descriptors(list: unknown, from: string): Array<{ type: "public-key"; id: string; transports?: string[] }> {
  if (!Array.isArray(list))
    throw new DiagnosticError(HAMUR_E5112, { text: `${from} must return an array of { id, transports? }` })
  return list.map((entry) => {
    if (!isRecord(entry) || typeof entry.id !== "string" || !fromBase64Url(entry.id))
      throw new DiagnosticError(HAMUR_E5112, {
        text: `${from} must return an array of { id, transports? } with a base64url id`,
      })
    const transports = transportsOf(entry.transports)
    return { type: "public-key" as const, id: entry.id, ...(transports ? { transports } : {}) }
  })
}

async function start(event: HamurEvent, cookie: FlowCookie, value: Challenge): Promise<void> {
  setCookie(event, cookie.name, await sealFor(value, { purpose: PURPOSE, ttl: TTL }), {
    ...cookie.options,
    maxAge: TTL,
  })
}

/** Opens the route's challenge cookie, read by its one name and deleted, and marks it used; a missing, foreign or used one fails `challenge`. */
async function openChallenge(event: HamurEvent, cookie: FlowCookie, kind: Kind, route: string): Promise<Challenge> {
  const sealed = getCookie(event, cookie.name)
  deleteCookie(event, cookie.name, cookie.options)
  const value = sealed === undefined ? undefined : await unsealFor(sealed, { purpose: PURPOSE })
  if (!isChallenge(value, kind, route)) throw failed("challenge")
  if ((await useStorage("session").increment(`webauthn:${value.id}`, 1, { ttl: TTL })) !== 1) throw failed("challenge")
  return value
}

/** The `clientDataJSON` checks: type, challenge and origin. */
function checkClientData(bytes: Uint8Array, type: string, sealed: Challenge, party: Party): void {
  let data: unknown
  try {
    data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes))
  } catch {
    throw failed("type")
  }
  if (!isRecord(data) || data.type !== type) throw failed("type")
  if (typeof data.challenge !== "string" || !timingSafeEqual(data.challenge, sealed.challenge))
    throw failed("challenge")
  if (typeof data.origin !== "string" || !party.origins.includes(data.origin)) throw failed("origin")
  if (data.crossOrigin === true || data.topOrigin !== undefined) throw failed("origin")
}

/** The authenticator data checks that need no attested credential. */
async function checkAuthenticatorData(
  data: AuthenticatorData,
  party: Party,
  userVerification: WebAuthnUserVerification,
): Promise<void> {
  if (!timingSafeEqual(data.rpIdHash, await sha256(new TextEncoder().encode(party.id)))) throw failed("rpIdHash")
  if (!(data.flags & UP)) throw failed("userPresence")
  if (userVerification === "required" && !(data.flags & UV)) throw failed("userVerification")
  if (data.flags & BS && !(data.flags & BE)) throw failed("backupState")
}

interface CredentialResponse {
  id: string
  raw: Uint8Array<ArrayBuffer>
  fields: Record<string, unknown>
  clientData: Uint8Array<ArrayBuffer>
}

/** The `response` of a verify step, `PublicKeyCredential.toJSON()`'s shape; anything else is `Invalid WebAuthn request`. */
function credentialResponse(value: unknown): CredentialResponse {
  if (
    !isRecord(value) ||
    value.type !== "public-key" ||
    typeof value.id !== "string" ||
    typeof value.rawId !== "string" ||
    !isRecord(value.response)
  )
    throw invalid()
  const raw = fromBase64Url(value.rawId)
  const clientData =
    typeof value.response.clientDataJSON === "string" ? fromBase64Url(value.response.clientDataJSON) : undefined
  if (!raw || !clientData) throw invalid()
  return { id: value.id, raw, fields: value.response, clientData }
}

const bytesField = (fields: Record<string, unknown>, key: string): Uint8Array<ArrayBuffer> => {
  const value = fields[key]
  const bytes = typeof value === "string" ? fromBase64Url(value) : undefined
  if (!bytes) throw invalid()
  return bytes
}

function verificationOf(given: WebAuthnUserVerification | undefined, name: string): WebAuthnUserVerification {
  const value = given ?? "preferred"
  if (!VERIFICATIONS.includes(value))
    throw new DiagnosticError(HAMUR_E5110, {
      text: `${name} userVerification must be "required", "preferred" or "discouraged" (got ${JSON.stringify(value)})`,
    })
  return value
}

async function stepContext(event: HamurEvent, name: SingleUseName) {
  await checkSingleUse(name)
  const url = getRequestURL(event)
  const route = appPath(url.pathname)
  const cookie = await flowCookie({
    dev: Boolean(import.meta.dev),
    protocol: url.protocol,
    route,
    formPost: false,
    flow: "webauthn",
  })
  event.response.headers.set("cache-control", "no-store")
  return { route, cookie, body: await readStep(event) }
}

/** The body of a raw `POST` handler that registers a passkey in two steps, `{ step: "options", user }` and `{ step: "verify", response }`. */
export function webAuthnRegister(
  options: WebAuthnRegisterOptions,
): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  const userVerification = verificationOf(options.userVerification, "webAuthnRegister")
  if (typeof options.onSuccess !== "function")
    throw new DiagnosticError(HAMUR_E5111, { text: "webAuthnRegister needs onSuccess" })
  if (options.getUserHandle && !options.validateUser)
    throw new DiagnosticError(HAMUR_E5111, {
      text: "webAuthnRegister getUserHandle needs validateUser: a user handle is looked up only for a userName validateUser accepted",
    })
  if (options.excludeCredentials && !options.validateUser)
    throw new DiagnosticError(HAMUR_E5111, {
      text: "webAuthnRegister excludeCredentials needs validateUser: an account's credentials are listed only for a userName validateUser accepted",
    })

  return async (_input, { event }) => {
    const { route, cookie, body } = await stepContext(event, "webAuthnRegister")
    const party = relyingParty(event)

    if (body.step === "options") {
      const user = body.user
      if (!isRecord(user) || !isName(user.userName) || (user.displayName !== undefined && !isName(user.displayName)))
        throw invalid()
      const given: WebAuthnUser = {
        userName: user.userName as string,
        ...(user.displayName === undefined ? {} : { displayName: user.displayName as string }),
      }
      let userHandle: string | undefined
      let exclude: ReturnType<typeof descriptors> = []
      if (options.validateUser) {
        await options.validateUser(given, event)
        if (options.getUserHandle) {
          userHandle = await options.getUserHandle(event, given.userName)
          const bytes = userHandle === undefined ? undefined : fromBase64Url(userHandle)
          if (userHandle !== undefined && !(bytes && bytes.length > 0 && bytes.length <= MAX_HANDLE))
            throw new DiagnosticError(HAMUR_E5112, {
              text: `webAuthnRegister getUserHandle must return a base64url user handle of 1 to ${MAX_HANDLE} bytes, or undefined`,
            })
        }
        if (options.excludeCredentials)
          exclude = descriptors(
            await options.excludeCredentials(event, given.userName),
            "webAuthnRegister excludeCredentials",
          )
      }
      userHandle ??= randomText(32)
      const challenge = randomText(32)
      await start(event, cookie, { kind: "register", route, challenge, id: randomText(16), ...given, userHandle })
      return {
        rp: { id: party.id, name: party.name },
        user: { id: userHandle, name: given.userName, displayName: given.displayName ?? given.userName },
        challenge,
        pubKeyCredParams: ALGORITHMS.map((alg) => ({ type: "public-key", alg })),
        timeout: TIMEOUT,
        excludeCredentials: exclude,
        authenticatorSelection: { residentKey: "preferred", userVerification },
        attestation: "none",
      }
    }

    const response = credentialResponse(body.response)
    const attestationBytes = bytesField(response.fields, "attestationObject")
    const sealed = await openChallenge(event, cookie, "register", route)
    checkClientData(response.clientData, "webauthn.create", sealed, party)

    let attestation: unknown
    try {
      attestation = decodeCBOR(attestationBytes)
    } catch {
      throw failed("attestation")
    }
    const fmt = attestation instanceof Map ? attestation.get("fmt") : undefined
    const statement = attestation instanceof Map ? attestation.get("attStmt") : undefined
    const authData = attestation instanceof Map ? attestation.get("authData") : undefined
    if (typeof fmt !== "string" || !(statement instanceof Map) || !(authData instanceof Uint8Array))
      throw failed("attestation")
    let data: AuthenticatorData
    try {
      data = parseAuthenticatorData(authData)
    } catch {
      throw failed("attestation")
    }

    await checkAuthenticatorData(data, party, userVerification)
    const attested = data.credential
    if (!(data.flags & AT) || !attested) throw failed("credentialId")
    if (
      response.id !== toBase64Url(response.raw) ||
      attested.id.length > MAX_CREDENTIAL_ID ||
      !timingSafeEqual(attested.id, response.raw)
    )
      throw failed("credentialId")

    const key = coseToJWK(attested.publicKey)
    if (!key) throw failed("algorithm")
    let verifier: CryptoKey
    try {
      verifier = await importJWK(key.jwk, key.algorithm)
    } catch {
      throw failed("algorithm")
    }

    if (fmt === "none" && statement.size !== 0) throw failed("attestation")
    if (fmt === "packed" && !statement.has("x5c")) {
      const signature = statement.get("sig")
      if (statement.get("alg") !== key.algorithm || !(signature instanceof Uint8Array)) throw failed("attestation")
      const signed = concat(authData, await sha256(response.clientData))
      if (!(await verifySignature(verifier, key.algorithm, signature, signed))) throw failed("attestation")
    }

    const transports = transportsOf(response.fields.transports)
    const credential: WebAuthnCredential = {
      id: response.id,
      userHandle: sealed.userHandle!,
      publicKey: key.jwk,
      algorithm: key.algorithm,
      counter: data.signCount,
      ...(transports ? { transports } : {}),
      backupEligible: Boolean(data.flags & BE),
      backedUp: Boolean(data.flags & BS),
      userVerified: Boolean(data.flags & UV),
    }
    const user = {
      userName: sealed.userName!,
      ...(sealed.displayName === undefined ? {} : { displayName: sealed.displayName }),
      userHandle: sealed.userHandle!,
    }
    const value = await options.onSuccess(event, { credential, user })
    return value === undefined ? { verified: true } : value
  }
}

/** The body of a raw `POST` handler that signs in with a passkey in two steps, `{ step: "options", user? }` and `{ step: "verify", response }`. */
export function webAuthnAuthenticate(
  options: WebAuthnAuthenticateOptions,
): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  const userVerification = verificationOf(options.userVerification, "webAuthnAuthenticate")
  if (typeof options.getCredential !== "function")
    throw new DiagnosticError(HAMUR_E5111, { text: "webAuthnAuthenticate needs getCredential" })
  if (typeof options.onSuccess !== "function")
    throw new DiagnosticError(HAMUR_E5111, { text: "webAuthnAuthenticate needs onSuccess" })

  return async (_input, { event }) => {
    const { route, cookie, body } = await stepContext(event, "webAuthnAuthenticate")
    const party = relyingParty(event)

    if (body.step === "options") {
      const user = body.user
      if (user !== undefined && !(isRecord(user) && isName(user.userName))) throw invalid()
      const userName = isRecord(user) ? (user.userName as string) : undefined
      const allow =
        userName !== undefined && options.allowCredentials
          ? descriptors(await options.allowCredentials(event, userName), "webAuthnAuthenticate allowCredentials")
          : []
      const challenge = randomText(32)
      await start(event, cookie, {
        kind: "authenticate",
        route,
        challenge,
        id: randomText(16),
        ...(userName === undefined ? {} : { userName }),
        ...(allow.length ? { allow: allow.map((entry) => entry.id) } : {}),
      })
      return { challenge, timeout: TIMEOUT, rpId: party.id, allowCredentials: allow, userVerification }
    }

    const response = credentialResponse(body.response)
    const authData = bytesField(response.fields, "authenticatorData")
    const signature = bytesField(response.fields, "signature")
    const handle = response.fields.userHandle
    if (handle !== undefined && handle !== null && typeof handle !== "string") throw invalid()
    const sealed = await openChallenge(event, cookie, "authenticate", route)
    checkClientData(response.clientData, "webauthn.get", sealed, party)

    const data = readHeader(authData)
    if (!data) throw failed("rpIdHash")
    await checkAuthenticatorData(data, party, userVerification)

    if (response.id !== toBase64Url(response.raw)) throw failed("credential")
    if (sealed.allow && !sealed.allow.includes(response.id)) throw failed("credential")
    const credential = await options.getCredential(event, response.id)
    if (!credential) throw failed("credential")
    const userHandle = typeof handle === "string" && handle !== "" ? handle : undefined
    if (userHandle === undefined ? !sealed.allow : !timingSafeEqual(userHandle, credential.userHandle))
      throw failed("userHandle")
    if (Boolean(data.flags & BE) !== credential.backupEligible) throw failed("backupState")

    let verifier: CryptoKey
    try {
      verifier = await importJWK(credential.publicKey, credential.algorithm)
    } catch {
      throw failed("signature")
    }
    if (
      !(await verifySignature(
        verifier,
        credential.algorithm,
        signature,
        concat(authData, await sha256(response.clientData)),
      ))
    )
      throw failed("signature")

    const counter = data.signCount
    if ((credential.counter !== 0 || counter !== 0) && counter <= credential.counter) throw failed("signCount")
    const value = await options.onSuccess(event, { credential, counter, backedUp: Boolean(data.flags & BS) })
    return value === undefined ? { verified: true } : value
  }
}
