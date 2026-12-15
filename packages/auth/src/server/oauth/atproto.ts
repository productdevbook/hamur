/// <reference path="../../env.d.ts" />
import { DiagnosticError } from "hamur/server/internal"
import { baseURL } from "#hamur/auth/guards"
import { createError, getRequestURL, type HandlerContext, type HamurEvent } from "hamur/server"
import { AtprotoResolveError, atprotoFetch, hostProblem, urlProblem, type AtprotoAnswer } from "./atproto-fetch.ts"
import { createDPoPKey, dpopProof } from "./dpop.ts"
import { createOAuthHandler, errorCode, type OAuthError, type OAuthTokens } from "./handler.ts"
import { ATPROTO_METADATA_ROUTE } from "./providers/catalog.ts"
import { HAMUR_E5130 } from "../../diagnostics/HAMUR_E5130.ts"

/** The client metadata document of an AT Protocol OAuth client (atproto OAuth, "Client ID Metadata Document"). */
export interface AtprotoClientMetadata {
  client_id: string
  client_name?: string
  client_uri?: string
  logo_uri?: string
  tos_uri?: string
  policy_uri?: string
  redirect_uris: string[]
  scope: string
  grant_types: string[]
  response_types: string[]
  application_type: "web" | "native"
  token_endpoint_auth_method: "none"
  dpop_bound_access_tokens: true
  [key: string]: unknown
}

export interface AtprotoResult {
  did: string
  handle: string
  tokens: OAuthTokens
  /** The private ES256 key the tokens are bound to (DPoP); a request with them needs a proof signed with it. */
  dpopKey: JsonWebKey
}

export interface OAuthAtprotoOptions {
  /** Fields of the served client metadata; `client_id`, `token_endpoint_auth_method` and `dpop_bound_access_tokens` stay Hamur's. */
  clientMetadata?: Partial<AtprotoClientMetadata>
  /** Default `["atproto"]`; `atproto` is added when missing. */
  scope?: string[]
  onSuccess(event: HamurEvent, result: AtprotoResult): unknown
  onError?(event: HamurEvent, error: OAuthError): unknown
}

interface Resolved {
  did: string
  handle: string
  issuer: string
  par: string
  authorize: string
  token: string
}

interface FlowData {
  did: string
  handle: string
  token: string
  dpopKey: JsonWebKey
  nonce?: string
}

const PROVIDER = "atproto"
const UNRESOLVED = "AT Protocol handle could not be resolved"
const MISMATCH = "AT Protocol handle does not match its DID"
const DID = /^did:(?:plc:[a-z2-7]{24}|web:[a-z0-9.-]+)$/
// The token endpoint, the DID and the nonce are sealed in the flow cookie, which must stay under 4 KB.
const MAX_URL = 2048
const MAX_NONCE = 256

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
const isStrings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((entry) => typeof entry === "string")
function fail(reason: string): never {
  throw new AtprotoResolveError(reason)
}

/** What every `oauthAtproto` call of the app asked for, merged into the one client metadata document. */
const registered: { clientMetadata: Partial<AtprotoClientMetadata>; scope: string[] }[] = []

const appBase = (): string => baseURL.replace(/\/+$/, "")
const clientIdOf = (origin: string): string => `${origin}${appBase()}${ATPROTO_METADATA_ROUTE}`

export function atprotoClientMetadata(origin: string, paths: string[]): AtprotoClientMetadata {
  const given = Object.assign(
    {},
    ...registered.map(({ clientMetadata }) => clientMetadata).reverse(),
  ) as Partial<AtprotoClientMetadata>
  const scope = [...new Set(registered.flatMap((entry) => entry.scope))]
  return {
    client_name: origin,
    client_uri: origin,
    redirect_uris: paths.map((path) => `${origin}${appBase()}${path}`),
    scope: (scope.length ? scope : ["atproto"]).join(" "),
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
    application_type: "web",
    ...given,
    client_id: clientIdOf(origin),
    token_endpoint_auth_method: "none",
    dpop_bound_access_tokens: true,
  }
}

async function json(url: string): Promise<Record<string, unknown>> {
  const answer = await atprotoFetch(url, { headers: { accept: "application/json" } })
  if (!answer.ok) fail(`${url} answered ${answer.status}`)
  return parsed(answer) ?? fail(`${url} did not answer a JSON object`)
}

function parsed(answer: AtprotoAnswer): Record<string, unknown> | undefined {
  try {
    const value: unknown = JSON.parse(answer.text)
    return isRecord(value) ? value : undefined
  } catch {
    return undefined
  }
}

function httpsURL(value: unknown, what: string): string {
  if (typeof value !== "string") return fail(`${what} is missing`)
  if (value.length > MAX_URL) return fail(`${what} is longer than ${MAX_URL} characters`)
  const problem = urlProblem(value)
  return problem === undefined ? value : fail(`${what} ${value}: ${problem}`)
}

async function resolve(given: string | null): Promise<Resolved> {
  const handle = (given ?? "").toLowerCase()
  if (!handle) fail("no handle")
  const syntax = hostProblem(handle)
  if (syntax !== undefined) fail(`handle ${JSON.stringify(handle)}: ${syntax}`)

  const named = await atprotoFetch(`https://${handle}/.well-known/atproto-did`, { headers: { accept: "text/plain" } })
  if (!named.ok) fail(`https://${handle}/.well-known/atproto-did answered ${named.status}`)
  const did = named.text.trim()
  if (!DID.test(did)) fail(`https://${handle}/.well-known/atproto-did did not answer a did:plc or did:web`)

  const document = await json(
    did.startsWith("did:plc:")
      ? `https://plc.directory/${did}`
      : `https://${did.slice("did:web:".length)}/.well-known/did.json`,
  )
  if (document.id !== did) fail(`the DID document of ${did} names another id`)
  const aliases = isStrings(document.alsoKnownAs) ? document.alsoKnownAs : []
  if (!aliases.some((alias) => alias.toLowerCase() === `at://${handle}`))
    throw createError({ status: 401, message: MISMATCH })

  const services = Array.isArray(document.service) ? document.service.filter(isRecord) : []
  const pds = services.find(
    (service) =>
      (service.id === "#atproto_pds" || service.id === `${did}#atproto_pds`) &&
      service.type === "AtprotoPersonalDataServer",
  )
  const pdsOrigin = new URL(httpsURL(pds?.serviceEndpoint, "the PDS")).origin

  const resource = await json(`${pdsOrigin}/.well-known/oauth-protected-resource`)
  const servers = isStrings(resource.authorization_servers) ? resource.authorization_servers : []
  const issuer = new URL(httpsURL(servers[0], "the authorization server")).origin

  const metadata = await json(`${issuer}/.well-known/oauth-authorization-server`)
  if (metadata.issuer !== issuer) fail(`the authorization server metadata's issuer is not ${issuer}`)
  return {
    did,
    handle,
    issuer,
    par: httpsURL(metadata.pushed_authorization_request_endpoint, "pushed_authorization_request_endpoint"),
    authorize: httpsURL(metadata.authorization_endpoint, "authorization_endpoint"),
    token: httpsURL(metadata.token_endpoint, "token_endpoint"),
  }
}

/** A form `POST` with a DPoP proof; a `use_dpop_nonce` error is sent again once with the server's `DPoP-Nonce` (RFC 9449 §8). */
async function dpopPost(
  url: string,
  body: URLSearchParams,
  key: JsonWebKey,
  nonce: string | undefined,
): Promise<{ answer: AtprotoAnswer; json: Record<string, unknown> | undefined; nonce: string | undefined }> {
  for (let attempt = 0; ; attempt++) {
    const headers = {
      "content-type": "application/x-www-form-urlencoded",
      accept: "application/json",
      dpop: await dpopProof(key, "POST", url, nonce),
    }
    const answer = await atprotoFetch(url, { method: "POST", headers, body: body.toString() })
    const fresh = answer.headers.get("dpop-nonce") ?? nonce
    if (fresh !== undefined && fresh.length > MAX_NONCE)
      fail(`${url} sent a DPoP-Nonce longer than ${MAX_NONCE} characters`)
    const json = parsed(answer)
    if (attempt === 0 && !answer.ok && json?.error === "use_dpop_nonce" && fresh !== undefined && fresh !== nonce) {
      nonce = fresh
      continue
    }
    return { answer, json, nonce: fresh }
  }
}

function unresolved(event: HamurEvent, error: unknown): never {
  if (!(error instanceof AtprotoResolveError)) throw error
  event.log.child({ name: "hamur" }).debug(UNRESOLVED, { reason: error.message })
  throw createError({ status: 400, message: UNRESOLVED })
}

const isFlowData = (value: unknown): value is FlowData =>
  isRecord(value) &&
  typeof value.did === "string" &&
  typeof value.handle === "string" &&
  typeof value.token === "string" &&
  isRecord(value.dpopKey) &&
  (value.nonce === undefined || typeof value.nonce === "string")

export function oauthAtproto(options: OAuthAtprotoOptions): (input: unknown, ctx: HandlerContext) => Promise<unknown> {
  if (options.scope !== undefined && !isStrings(options.scope))
    throw new DiagnosticError(HAMUR_E5130, { subject: "oauthAtproto scope", expected: "an array of strings" })
  if (options.clientMetadata !== undefined && !isRecord(options.clientMetadata))
    throw new DiagnosticError(HAMUR_E5130, { subject: "oauthAtproto clientMetadata", expected: "an object" })
  const given = options.scope ?? ["atproto"]
  const scope = given.includes("atproto") ? given : ["atproto", ...given]
  registered.push({ clientMetadata: options.clientMetadata ?? {}, scope })

  return createOAuthHandler(
    {
      authorizationURL: "https://atproto.invalid/",
      tokenURL: "https://atproto.invalid/",
      clientId: "",
      scope,
      tokenAuth: "none",
      onSuccess: (event, { user, tokens }) =>
        options.onSuccess(event, { ...(user as Omit<AtprotoResult, "tokens">), tokens }),
      ...(options.onError ? { onError: options.onError } : {}),
    },
    {
      provider: PROVIDER,
      clientId: (event) => clientIdOf(getRequestURL(event).origin),
      clientSecret: () => "",
      async authorize({ event, params }) {
        try {
          const target = await resolve(getRequestURL(event).searchParams.get("handle"))
          const dpopKey = await createDPoPKey()
          params.set("login_hint", target.handle)
          const pushed = await dpopPost(target.par, params, dpopKey, undefined)
          const requestURI = pushed.json?.request_uri
          if (!pushed.answer.ok || typeof requestURI !== "string" || requestURI.length > MAX_URL) {
            const error = typeof pushed.json?.error === "string" ? `: ${errorCode(pushed.json.error)}` : ""
            fail(`the pushed authorization request answered ${pushed.answer.status}${error}`)
          }
          const location = new URL(target.authorize)
          location.searchParams.set("client_id", params.get("client_id")!)
          location.searchParams.set("request_uri", requestURI)
          const data: FlowData = {
            did: target.did,
            handle: target.handle,
            token: target.token,
            dpopKey,
            ...(pushed.nonce === undefined ? {} : { nonce: pushed.nonce }),
          }
          return { location: location.href, issuer: target.issuer, data: { ...data } }
        } catch (error) {
          return unresolved(event, error)
        }
      },
      async tokenRequest({ event, body, data }) {
        if (!isFlowData(data)) throw createError({ status: 400, message: "Invalid OAuth state" })
        let sent: Awaited<ReturnType<typeof dpopPost>>
        try {
          sent = await dpopPost(data.token, body, data.dpopKey, data.nonce)
        } catch (error) {
          return unresolved(event, error)
        }
        const granted = typeof sent.json?.scope === "string" ? sent.json.scope.split(" ") : []
        const dpop = typeof sent.json?.token_type === "string" && sent.json.token_type.toLowerCase() === "dpop"
        if (!sent.answer.ok || !sent.json || !dpop || !granted.includes("atproto")) {
          const error =
            typeof sent.json?.error === "string"
              ? { error: errorCode(sent.json.error) }
              : sent.answer.ok
                ? { reason: "not a DPoP token with the atproto scope" }
                : {}
          event.log
            .child({ name: "hamur" })
            .warn("OAuth token request failed", { status: sent.answer.status, ...error })
          throw createError({ status: 401, message: "OAuth token request failed" })
        }
        return sent.json
      },
      async profile({ tokens, data }) {
        if (!isFlowData(data)) throw createError({ status: 400, message: "Invalid OAuth state" })
        if (tokens.sub !== data.did) throw createError({ status: 401, message: MISMATCH })
        return { did: data.did, handle: data.handle, dpopKey: data.dpopKey }
      },
    },
  )
}
