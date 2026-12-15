import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { signJWT, type JWTPayload } from "hamur/server"
import { diagnostic, sealFor } from "hamur/server/internal"
import { APP, event, mockAuthTemplates, providerStub, run, start, type Body, type Seen } from "../../../test/oauth.ts"
import { flowCookie } from "./cookie.ts"
import type { OAuthOIDCOptions } from "./oidc.ts"

mockAuthTemplates()

const CLIENT = "client-1"
const SECRET = "secret-1"
const KID = "oidc-1"

const HOSTS = {
  main: "idp.oidc.test",
  once: "once.oidc.test",
  concurrent: "concurrent.oidc.test",
  mismatch: "mismatch.oidc.test",
  post: "post.oidc.test",
  public: "public.oidc.test",
  down: "down.oidc.test",
  authString: "auth-string.oidc.test",
  issString: "iss-string.oidc.test",
  hmacOnly: "hmac-only.oidc.test",
} as const

function discovery(host: string): Record<string, unknown> {
  const base = `https://${host}`
  const document: Record<string, unknown> = {
    issuer: host === HOSTS.mismatch ? "https://other.oidc.test" : base,
    authorization_endpoint: `${base}/authorize`,
    token_endpoint: `${base}/token`,
    jwks_uri: `${base}/jwks`,
    id_token_signing_alg_values_supported: ["RS256", "HS256", "none"],
    token_endpoint_auth_methods_supported: ["client_secret_basic", "client_secret_post"],
  }
  if (host === HOSTS.post) {
    document.token_endpoint_auth_methods_supported = ["private_key_jwt", "client_secret_post"]
    document.authorization_response_iss_parameter_supported = true
  }
  if (host === HOSTS.public) document.token_endpoint_auth_methods_supported = ["none"]
  if (host === HOSTS.authString) document.token_endpoint_auth_methods_supported = "client_secret_post"
  if (host === HOSTS.issString) document.authorization_response_iss_parameter_supported = "true"
  if (host === HOSTS.hmacOnly) document.id_token_signing_alg_values_supported = ["HS256"]
  return document
}

/** The ID token's claims and options for a code `<case>.<nonce>`. */
function idTokenFor(
  kind: string,
  nonce: string,
): { claims: JWTPayload; audience: string | string[]; expiresIn: number } {
  const claims: JWTPayload = { sub: "user-1", email: "ada@example.com", nonce }
  switch (kind) {
    case "aud":
      return { claims, audience: "other-client", expiresIn: 600 }
    case "nonce":
      return { claims: { ...claims, nonce: "another-nonce" }, audience: CLIENT, expiresIn: 600 }
    case "exp":
      return { claims, audience: CLIENT, expiresIn: -120 }
    case "skew":
      return { claims, audience: CLIENT, expiresIn: -30 }
    case "azp":
      return { claims: { ...claims, azp: "other-client" }, audience: CLIENT, expiresIn: 600 }
    case "extra":
      return { claims: { ...claims, azp: CLIENT }, audience: [CLIENT, "api.example"], expiresIn: 600 }
    case "extra-no-azp":
      return { claims, audience: [CLIENT, "api.example"], expiresIn: 600 }
    case "no-iat":
      return { claims: { ...claims, iat: undefined }, audience: CLIENT, expiresIn: 600 }
    case "sub-empty":
      return { claims: { ...claims, sub: "" }, audience: CLIENT, expiresIn: 600 }
    case "sub-number":
      return { claims: { ...claims, sub: 7 } as unknown as JWTPayload, audience: CLIENT, expiresIn: 600 }
    case "sub-object":
      return { claims: { ...claims, sub: { id: "user-1" } } as unknown as JWTPayload, audience: CLIENT, expiresIn: 600 }
    default:
      return { claims, audience: CLIENT, expiresIn: 600 }
  }
}

const echo = { onSuccess: (_event: unknown, result: { user: unknown; tokens: unknown }) => Response.json(result) }

describe("oauthOIDC against a stub OpenID provider", () => {
  let stub: ReturnType<typeof providerStub>
  let oauthOIDC: (options: OAuthOIDCOptions) => Body

  beforeAll(async () => {
    ;({ oauthOIDC } = await import("./oidc.ts"))
    const pair = (await crypto.subtle.generateKey(
      { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
      true,
      ["sign", "verify"],
    )) as CryptoKeyPair
    const jwk = { ...(await crypto.subtle.exportKey("jwk", pair.publicKey)), kid: KID, alg: "RS256", use: "sig" }
    stub = providerStub(async (seen: Seen) => {
      const path = seen.path.split("?")[0]
      if (seen.method === "GET" && path === "/.well-known/openid-configuration") {
        if (seen.host === HOSTS.down) return new Response(null, { status: 503 })
        if (seen.host === HOSTS.concurrent) await Bun.sleep(50)
        return Response.json(discovery(seen.host))
      }
      if (seen.method === "GET" && path === "/jwks") return Response.json({ keys: [jwk] })
      if (seen.method === "POST" && path === "/token") {
        const code = new URLSearchParams(seen.body).get("code") ?? ""
        const dot = code.indexOf(".")
        const { claims, audience, expiresIn } = idTokenFor(code.slice(0, dot), code.slice(dot + 1))
        const idToken = await signJWT(claims, pair.privateKey, {
          alg: "RS256",
          kid: KID,
          issuer: `https://${seen.host}`,
          audience,
          expiresIn,
        })
        return Response.json({ access_token: "tok-1", token_type: "Bearer", id_token: idToken })
      }
      return new Response(null, { status: 404 })
    })
  })
  afterAll(() => stub?.stop())

  const handler = (host: string, options: Partial<OAuthOIDCOptions> = {}) =>
    oauthOIDC({ issuer: `https://${host}`, clientId: CLIENT, clientSecret: SECRET, ...echo, ...options })

  async function flow(body: Body, kind: string, query = "") {
    const { location, cookie } = await start(body, "/auth/sso")
    const code = `${kind}.${location.searchParams.get("nonce")}`
    const before = stub.seen.length
    const answer = await run(
      body,
      event(`/auth/sso?code=${encodeURIComponent(code)}&state=${location.searchParams.get("state")}${query}`, {
        headers: { cookie },
      }),
    )
    return { location, answer, seen: stub.seen.slice(before) }
  }

  const refusal = (answer: unknown) => [(answer as { status: number }).status, (answer as Error).message]

  /** A callback to `/auth/sso` carrying a flow cookie sealed here, so no start (and no discovery) runs first. */
  async function sealedCallback(body: Body, query: string, flow: Record<string, unknown> = {}) {
    const cookie = await flowCookie({ dev: false, protocol: "https:", route: "/auth/sso", formPost: false })
    const sealed = await sealFor(
      {
        state: "s1",
        verifier: "v".repeat(43),
        nonce: "n1",
        redirectURI: `${APP}/auth/sso`,
        provider: "oidc",
        route: "/auth/sso",
        ...flow,
      },
      { purpose: "hamur-oauth", ttl: 600 },
    )
    return run(body, event(`/auth/sso?state=s1&${query}`, { headers: { cookie: `${cookie.name}=${sealed}` } }))
  }

  const discoveries = (host: string, from: number) =>
    stub.seen.slice(from).filter((entry) => entry.host === host && entry.path === "/.well-known/openid-configuration")
      .length

  test("a full flow: discovery's endpoints, a nonce and PKCE at the start, Basic client authentication, and onSuccess with the verified claims", async () => {
    const { location, answer, seen } = await flow(handler(HOSTS.main), "good")
    expect(`${location.origin}${location.pathname}`).toBe("https://idp.oidc.test/authorize")
    expect(Object.fromEntries(location.searchParams)).toMatchObject({
      response_type: "code",
      client_id: CLIENT,
      redirect_uri: `${APP}/auth/sso`,
      scope: "openid profile email",
      code_challenge_method: "S256",
    })
    expect(location.searchParams.get("nonce")).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(answer).toBeInstanceOf(Response)
    const { user, tokens } = (await (answer as Response).json()) as {
      user: JWTPayload
      tokens: Record<string, unknown>
    }
    expect(user).toMatchObject({
      sub: "user-1",
      email: "ada@example.com",
      iss: "https://idp.oidc.test",
      aud: CLIENT,
      nonce: location.searchParams.get("nonce")!,
    })
    expect(tokens.access_token).toBe("tok-1")
    const token = seen.find((entry) => entry.path === "/token")!
    expect(token.headers.get("authorization")).toBe(`Basic ${btoa(`${CLIENT}:${SECRET}`)}`)
    const body = new URLSearchParams(token.body)
    expect([
      body.has("client_secret"),
      new Bun.CryptoHasher("sha256").update(body.get("code_verifier")!).digest("base64url"),
    ]).toEqual([false, location.searchParams.get("code_challenge")!])
  })

  test("openid is added to a scope that lacks it", async () => {
    const { location } = await start(handler(HOSTS.main, { scope: ["email"] }), "/auth/sso")
    expect(location.searchParams.get("scope")).toBe("openid email")
  })

  test("an id_token with a wrong aud, a wrong nonce or an expired exp answers 401 naming the claim", async () => {
    const body = handler(HOSTS.main)
    expect(refusal((await flow(body, "aud")).answer)).toEqual([401, "Invalid ID token: aud"])
    expect(refusal((await flow(body, "nonce")).answer)).toEqual([401, "Invalid ID token: nonce"])
    expect(refusal((await flow(body, "exp")).answer)).toEqual([401, "Invalid ID token: exp"])
    expect(refusal((await flow(body, "no-iat")).answer)).toEqual([401, "Invalid ID token: iat"])
  })

  test("a sub that is empty, a number or an object answers 401 naming sub", async () => {
    const body = handler(HOSTS.main)
    for (const kind of ["sub-empty", "sub-number", "sub-object"])
      expect(refusal((await flow(body, kind)).answer)).toEqual([401, "Invalid ID token: sub"])
  })

  test("with discovery down, an error callback reaches onError and a bad state answers 400, both without a discovery fetch", async () => {
    const errors: unknown[] = []
    const body = handler(HOSTS.down, {
      onError: (_event, error) => (errors.push(error), Response.json({ refused: true })),
    })
    const before = stub.seen.length
    expect(await sealedCallback(body, "error=access_denied")).toBeInstanceOf(Response)
    expect(errors).toEqual([{ error: "access_denied" }])
    expect(refusal(await sealedCallback(body, "code=good.n1", { state: "other" }))).toEqual([
      400,
      "Invalid OAuth state",
    ])
    expect(stub.seen.length).toBe(before)
    expect(refusal(await run(body, event("/auth/sso")))).toEqual([502, "OIDC discovery failed"])
  })

  test("a flow cookie without a nonce answers 400 before the code is exchanged", async () => {
    const body = handler(HOSTS.main)
    const before = stub.seen.length
    expect(refusal(await sealedCallback(body, "code=good.n1", { nonce: undefined }))).toEqual([
      400,
      "Invalid OAuth state",
    ])
    expect(stub.seen.slice(before).some((entry) => entry.path === "/token")).toBe(false)
  })

  test("a document whose optional fields have the wrong type, or that names no algorithm Hamur verifies, answers 502 at the start", async () => {
    for (const host of [HOSTS.authString, HOSTS.issString, HOSTS.hmacOnly]) {
      const before = stub.seen.length
      expect(refusal(await run(handler(host), event("/auth/sso")))).toEqual([502, "OIDC discovery failed"])
      expect(stub.seen.slice(before).some((entry) => entry.path === "/token")).toBe(false)
    }
  })

  test("an exp 30 s past is inside the 60 s clock tolerance", async () => {
    const { answer } = await flow(handler(HOSTS.main), "skew")
    expect(answer).toBeInstanceOf(Response)
  })

  test("another client's azp answers 401 naming azp; an extra audience answers 401 naming aud unless audiences lists it", async () => {
    expect(refusal((await flow(handler(HOSTS.main), "azp")).answer)).toEqual([401, "Invalid ID token: azp"])
    expect(refusal((await flow(handler(HOSTS.main), "extra")).answer)).toEqual([401, "Invalid ID token: aud"])
    const listed = handler(HOSTS.main, { audiences: ["api.example"] })
    const { answer } = await flow(listed, "extra")
    expect(((await (answer as Response).json()) as { user: JWTPayload }).user.aud).toEqual([CLIENT, "api.example"])
    expect(refusal((await flow(listed, "extra-no-azp")).answer)).toEqual([401, "Invalid ID token: azp"])
  })

  test("discovery is fetched once for two flows", async () => {
    const body = handler(HOSTS.once)
    const before = stub.seen.length
    for (let i = 0; i < 2; i++) expect((await flow(body, "good")).answer).toBeInstanceOf(Response)
    expect(discoveries(HOSTS.once, before)).toBe(1)
  })

  test("concurrent starts share one discovery fetch", async () => {
    const body = handler(HOSTS.concurrent)
    const before = stub.seen.length
    const answers = await Promise.all([1, 2, 3].map(() => run(body, event("/auth/sso"))))
    for (const answer of answers) expect((answer as Response).status).toBe(302)
    expect(discoveries(HOSTS.concurrent, before)).toBe(1)
  })

  test("a discovery issuer other than the configured one answers 502", async () => {
    const answer = await run(handler(HOSTS.mismatch), event("/auth/sso"))
    expect(refusal(answer)).toEqual([502, "OIDC discovery issuer mismatch"])
  })

  test("client_secret_post when the document lists only it, and the iss parameter required when the document supports it", async () => {
    const body = handler(HOSTS.post)
    const missing = await flow(body, "good")
    expect(refusal(missing.answer)).toEqual([400, "OAuth issuer mismatch"])
    const { answer, seen } = await flow(body, "good", `&iss=${encodeURIComponent(`https://${HOSTS.post}`)}`)
    expect(answer).toBeInstanceOf(Response)
    const token = seen.find((entry) => entry.path === "/token")!
    const sent = new URLSearchParams(token.body)
    expect([token.headers.get("authorization"), sent.get("client_id"), sent.get("client_secret")]).toEqual([
      null,
      CLIENT,
      SECRET,
    ])
  })

  test("without clientSecret the client is public: no secret is sent, and a provider that offers only Basic answers 502", async () => {
    const { answer, seen } = await flow(
      oauthOIDC({ issuer: `https://${HOSTS.public}`, clientId: CLIENT, ...echo }),
      "good",
    )
    expect(answer).toBeInstanceOf(Response)
    const token = seen.find((entry) => entry.path === "/token")!
    const sent = new URLSearchParams(token.body)
    expect([
      token.headers.get("authorization"),
      sent.get("client_id"),
      sent.has("client_secret"),
      sent.has("code_verifier"),
    ]).toEqual([null, CLIENT, false, true])
    const refused = await run(handler(HOSTS.public), event("/auth/sso"))
    expect(refusal(refused)).toEqual([502, "OIDC provider supports no client authentication Hamur offers"])
  })

  test("an issuer that is not an https URL throws when the handler is defined", () => {
    expect(() => oauthOIDC({ issuer: "http://idp.oidc.test", clientId: CLIENT, ...echo })).toThrow(
      diagnostic(
        { code: "HAMUR_E5110", message: 'oauthOIDC issuer must be an https URL (got "http://idp.oidc.test")' },
        {},
      ),
    )
  })
})
