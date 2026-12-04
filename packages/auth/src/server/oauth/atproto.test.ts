import { afterAll, beforeAll, describe, expect, mock, test } from "bun:test"
import { verifyJWT, type JWTPayload } from "hamur/server"
import {
  APP,
  event,
  flowCookie,
  mockAuthTemplates,
  providerStub,
  run,
  type Body,
  type Seen,
} from "../../../test/oauth.ts"
import type { AtprotoClientMetadata, AtprotoResult, OAuthAtprotoOptions } from "./atproto.ts"

mockAuthTemplates()

const refusedHosts = new Set<string>()
const checkedHosts: string[] = []
mock.module("#hamur/auth/atproto", () => ({
  routes: [],
  hostFetch: async (url: string, init: RequestInit) => {
    const host = new URL(url).hostname
    checkedHosts.push(host)
    if (refusedHosts.has(host)) throw new Error("resolves to 127.0.0.1, a private, loopback or link-local address")
    return fetch(url, init)
  },
}))

const AS = "https://auth.example.com"
const AS_OTHER = "https://auth2.example.com"
const NONCE = "nonce-1"
const CLIENT_ID = `${APP}/_hamur/auth/atproto/client-metadata.json`
const REDIRECT = `${APP}/auth/bluesky`
const UNRESOLVED = [400, "AT Protocol handle could not be resolved"] as const
const MISMATCH = [401, "AT Protocol handle does not match its DID"] as const

const DIDS = {
  alice: "did:plc:abcdefghijklmnopqrstuvwx",
  bob: "did:plc:bbbbbbbbbbbbbbbbbbbbbbbb",
  dave: "did:plc:dddddddddddddddddddddddd",
  eve: "did:plc:eeeeeeeeeeeeeeeeeeeeeeee",
  stubborn: "did:plc:ssssssssssssssssssssssss",
  long: "did:plc:llllllllllllllllllllllll",
  longPds: "did:plc:pppppppppppppppppppppppp",
  web: "did:web:carol.example.com",
} as const

/** Each handle's DID, and the DID document's handle and PDS. */
const ACCOUNTS: Record<string, { did: string; alias: string; pds: string }> = {
  "alice.example.com": { did: DIDS.alice, alias: "alice.example.com", pds: "https://pds.example.com" },
  "bob.example.com": { did: DIDS.bob, alias: "carol.example.com", pds: "https://pds.example.com" },
  "dave.example.com": { did: DIDS.dave, alias: "dave.example.com", pds: "http://10.0.0.1" },
  "eve.example.com": { did: DIDS.eve, alias: "eve.example.com", pds: "https://pds2.example.com" },
  "stubborn.example.com": { did: DIDS.stubborn, alias: "stubborn.example.com", pds: "https://pds.example.com" },
  "long.example.com": { did: DIDS.long, alias: "long.example.com", pds: "https://pds3.example.com" },
  "longpds.example.com": {
    did: DIDS.longPds,
    alias: "longpds.example.com",
    pds: `https://pds.example.com/${"a".repeat(2048)}`,
  },
  "carol.example.com": { did: DIDS.web, alias: "carol.example.com", pds: "https://pds.example.com" },
}

const didDocument = (did: string) => {
  const account = Object.values(ACCOUNTS).find((entry) => entry.did === did)!
  return {
    "@context": ["https://www.w3.org/ns/did/v1"],
    id: did,
    alsoKnownAs: [`at://${account.alias}`],
    service: [{ id: "#atproto_pds", type: "AtprotoPersonalDataServer", serviceEndpoint: account.pds }],
  }
}

/** The DPoP proof of a request the stub received, verified with the key in its own header. */
async function proofOf(seen: Seen): Promise<{ claims: JWTPayload; jwk: JsonWebKey }> {
  const proof = seen.headers.get("dpop") ?? ""
  const header = JSON.parse(Buffer.from(proof.split(".")[0]!, "base64url").toString()) as {
    jwk: JsonWebKey
    typ: string
    alg: string
  }
  expect([header.typ, header.alg, "d" in header.jwk]).toEqual(["dpop+jwt", "ES256", false])
  const claims = await verifyJWT(proof, header.jwk, { algorithms: ["ES256"], typ: "dpop+jwt" })
  return { claims, jwk: header.jwk }
}

const nonceError = (nonce: string) =>
  Response.json({ error: "use_dpop_nonce" }, { status: 400, headers: { "dpop-nonce": nonce } })

describe("oauthAtproto against stubs of a PDS and an authorization server", () => {
  let stub: ReturnType<typeof providerStub>
  let oauthAtproto: (options: OAuthAtprotoOptions) => Body
  let metadataOf: (origin: string, paths: string[]) => AtprotoClientMetadata
  let body: Body
  let stubborn = 0
  const successes: AtprotoResult[] = []

  beforeAll(async () => {
    ;({ oauthAtproto, atprotoClientMetadata: metadataOf } = await import("./atproto.ts"))
    body = oauthAtproto({
      clientMetadata: { client_name: "Hamur test", client_id: "https://evil.example.com/metadata.json" },
      scope: ["transition:generic"],
      onSuccess: (_event, result) => (
        successes.push(result),
        Response.json({ did: result.did, handle: result.handle, tokens: result.tokens })
      ),
    })
    stub = providerStub(async (seen: Seen) => {
      const path = seen.path.split("?")[0]!
      if (path === "/.well-known/atproto-did") {
        if (seen.host === "moved.example.com")
          return new Response(null, {
            status: 302,
            headers: { location: "https://target.example.com/.well-known/atproto-did" },
          })
        if (seen.host === "big.example.com") return new Response(`${DIDS.alice}${" ".repeat(70_000)}`)
        const account = ACCOUNTS[seen.host]
        return account ? new Response(account.did) : new Response(null, { status: 404 })
      }
      if (seen.host === "plc.directory") return Response.json(didDocument(decodeURIComponent(path.slice(1))))
      if (seen.host === "carol.example.com" && path === "/.well-known/did.json")
        return Response.json(didDocument(DIDS.web))
      if (path === "/.well-known/oauth-protected-resource") {
        const server =
          seen.host === "pds2.example.com"
            ? AS_OTHER
            : seen.host === "pds3.example.com"
              ? "https://auth3.example.com"
              : AS
        return Response.json({ resource: `https://${seen.host}`, authorization_servers: [server] })
      }
      if (path === "/.well-known/oauth-authorization-server") {
        const issuer = `https://${seen.host}`
        return Response.json({
          issuer: seen.host === "auth2.example.com" ? "https://other.example.com" : issuer,
          pushed_authorization_request_endpoint: `${issuer}/oauth/par`,
          authorization_endpoint: `${issuer}/oauth/authorize`,
          token_endpoint:
            seen.host === "auth3.example.com" ? `${issuer}/oauth/token?${"t".repeat(2048)}` : `${issuer}/oauth/token`,
          authorization_response_iss_parameter_supported: true,
          dpop_signing_alg_values_supported: ["ES256"],
        })
      }
      if (seen.host === "auth.example.com" && path === "/oauth/par") {
        const { claims } = await proofOf(seen)
        expect([claims.htm, claims.htu]).toEqual(["POST", `${AS}/oauth/par`])
        if (new URLSearchParams(seen.body).get("login_hint") === "stubborn.example.com")
          return nonceError(`stubborn-${++stubborn}`)
        if (claims.nonce !== NONCE) return nonceError(NONCE)
        return Response.json(
          { request_uri: "urn:ietf:params:oauth:request_uri:req-1", expires_in: 60 },
          { status: 201, headers: { "dpop-nonce": NONCE } },
        )
      }
      if (seen.host === "auth.example.com" && path === "/oauth/token") {
        const { claims } = await proofOf(seen)
        expect([claims.htm, claims.htu]).toEqual(["POST", `${AS}/oauth/token`])
        if (claims.nonce !== NONCE) return nonceError(NONCE)
        const code = new URLSearchParams(seen.body).get("code")
        const tokenType = code === "bearer" ? "Bearer" : code === "lower-dpop" ? "dpop" : "DPoP"
        const scope =
          code === "no-atproto"
            ? "transition:generic"
            : code === "atproto-prefix"
              ? "atprotocol transition:generic"
              : "atproto transition:generic"
        return Response.json({
          access_token: "at-1",
          token_type: tokenType,
          refresh_token: "rt-1",
          scope,
          expires_in: 3600,
          sub: code === "other-sub" ? DIDS.bob : DIDS.alice,
        })
      }
      return new Response(null, { status: 404 })
    })
  })
  afterAll(() => stub?.stop())

  const refusal = (answer: unknown) => [(answer as { status: number }).status, (answer as Error).message]

  async function begin(handle: string) {
    const at = event(`/auth/bluesky?handle=${encodeURIComponent(handle)}`)
    const before = stub.seen.length
    const answer = await run(body, at)
    return { answer, at, seen: stub.seen.slice(before) }
  }

  async function signIn(handle: string, code = "good", iss = AS) {
    const started = await begin(handle)
    expect((started.answer as Response).status).toBe(302)
    const par = started.seen.filter((entry) => entry.path === "/oauth/par").at(-1)!
    const state = new URLSearchParams(par.body).get("state")!
    const before = stub.seen.length
    const answer = await run(
      body,
      event(`/auth/bluesky?code=${code}&state=${state}&iss=${encodeURIComponent(iss)}`, {
        headers: { cookie: flowCookie(started.at) },
      }),
    )
    return { started, answer, seen: stub.seen.slice(before) }
  }

  test("a full flow: the handle's DID, its document on plc.directory, the PDS, the authorization server, a pushed request with PKCE and DPoP, and onSuccess with the DID, the handle, the tokens and the DPoP key", async () => {
    const { started, answer, seen } = await signIn("Alice.Example.com")
    expect(started.seen.map((entry) => `${entry.method} ${entry.host}${entry.path}`)).toEqual([
      "GET alice.example.com/.well-known/atproto-did",
      `GET plc.directory/${DIDS.alice}`,
      "GET pds.example.com/.well-known/oauth-protected-resource",
      "GET auth.example.com/.well-known/oauth-authorization-server",
      "POST auth.example.com/oauth/par",
      "POST auth.example.com/oauth/par",
    ])
    const location = new URL((started.answer as Response).headers.get("location")!)
    expect([`${location.origin}${location.pathname}`, Object.fromEntries(location.searchParams)]).toEqual([
      `${AS}/oauth/authorize`,
      { client_id: CLIENT_ID, request_uri: "urn:ietf:params:oauth:request_uri:req-1" },
    ])
    const par = started.seen.at(-1)!
    const sent = Object.fromEntries(new URLSearchParams(par.body))
    expect(sent).toMatchObject({
      response_type: "code",
      client_id: CLIENT_ID,
      redirect_uri: REDIRECT,
      scope: "atproto transition:generic",
      code_challenge_method: "S256",
      login_hint: "alice.example.com",
    })
    expect(sent.state).toMatch(/^[A-Za-z0-9_-]{43}$/)

    expect(answer).toBeInstanceOf(Response)
    expect(await (answer as Response).json()).toEqual({
      did: DIDS.alice,
      handle: "alice.example.com",
      tokens: {
        access_token: "at-1",
        token_type: "DPoP",
        refresh_token: "rt-1",
        scope: "atproto transition:generic",
        expires_in: 3600,
        sub: DIDS.alice,
      },
    })
    const token = seen.find((entry) => entry.path === "/oauth/token")!
    const exchanged = new URLSearchParams(token.body)
    expect([
      exchanged.get("grant_type"),
      exchanged.get("client_id"),
      exchanged.get("redirect_uri"),
      exchanged.get("code"),
      token.headers.get("authorization"),
    ]).toEqual(["authorization_code", CLIENT_ID, REDIRECT, "good", null])
    expect(new Bun.CryptoHasher("sha256").update(exchanged.get("code_verifier")!).digest("base64url")).toBe(
      sent.code_challenge!,
    )

    const { dpopKey } = successes.at(-1)!
    const { jwk: parKey } = await proofOf(par)
    const { jwk: tokenKey } = await proofOf(token)
    expect([dpopKey.kty, dpopKey.crv, typeof dpopKey.d]).toEqual(["EC", "P-256", "string"])
    expect([parKey.x, parKey.y, tokenKey.x, tokenKey.y]).toEqual([dpopKey.x, dpopKey.y, dpopKey.x, dpopKey.y])
  })

  test("a use_dpop_nonce error is sent again once with the server's DPoP-Nonce; the token request starts with the nonce the pushed request got", async () => {
    const { started, seen } = await signIn("alice.example.com")
    const pars = started.seen.filter((entry) => entry.path === "/oauth/par")
    const nonces = await Promise.all(pars.map(async (entry) => (await proofOf(entry)).claims.nonce))
    expect(nonces).toEqual([undefined, NONCE])
    const tokens = seen.filter((entry) => entry.path === "/oauth/token")
    expect([tokens.length, (await proofOf(tokens[0]!)).claims.nonce]).toEqual([1, NONCE])
  })

  test("a server that asks for a new nonce again is not tried a third time: 400", async () => {
    const { answer, seen } = await begin("stubborn.example.com")
    expect(refusal(answer)).toEqual([...UNRESOLVED])
    expect(seen.filter((entry) => entry.path === "/oauth/par").length).toBe(2)
  })

  test("a did:web handle reads its document from the host's /.well-known/did.json", async () => {
    const { seen } = await begin("carol.example.com")
    expect(seen.slice(0, 2).map((entry) => `${entry.host}${entry.path}`)).toEqual([
      "carol.example.com/.well-known/atproto-did",
      "carol.example.com/.well-known/did.json",
    ])
  })

  test("a handle whose DID document names another handle answers 401 before any request to the authorization server", async () => {
    const { answer, seen } = await begin("bob.example.com")
    expect(refusal(answer)).toEqual([...MISMATCH])
    expect(seen.map((entry) => entry.host)).toEqual(["bob.example.com", "plc.directory"])
  })

  test("a token answer whose sub is not the DID answers 401", async () => {
    const before = successes.length
    const { answer } = await signIn("alice.example.com", "other-sub")
    expect(refusal(answer)).toEqual([...MISMATCH])
    expect(successes.length).toBe(before)
  })

  test("a token answer that is not a DPoP token, or whose scope lacks atproto, answers 401; DPoP matches without case", async () => {
    for (const code of ["bearer", "no-atproto", "atproto-prefix"]) {
      const before = successes.length
      expect([code, ...refusal((await signIn("alice.example.com", code)).answer)]).toEqual([
        code,
        401,
        "OAuth token request failed",
      ])
      expect(successes.length).toBe(before)
    }
    expect((await signIn("alice.example.com", "lower-dpop")).answer).toBeInstanceOf(Response)
  })

  test("a callback without iss, or with another, answers 400 before the code is exchanged", async () => {
    for (const iss of ["", "https://other.example.com"]) {
      const { answer, seen } = await signIn("alice.example.com", "good", iss)
      expect(refusal(answer)).toEqual([400, "OAuth issuer mismatch"])
      expect(seen).toEqual([])
    }
  })

  test("?handle=127.0.0.1, localhost and pds.internal, and no handle, answer 400 without a fetch", async () => {
    for (const handle of [
      "127.0.0.1",
      "localhost",
      "pds.internal",
      "a.example",
      "x.local",
      "-a.example.com",
      "alice.example.com:8443",
      "[::1]",
    ]) {
      const { answer, seen } = await begin(handle)
      expect([handle, ...refusal(answer)]).toEqual([handle, ...UNRESOLVED])
      expect(seen).toEqual([])
    }
    const before = stub.seen.length
    expect(refusal(await run(body, event("/auth/bluesky")))).toEqual([...UNRESOLVED])
    expect(stub.seen.length).toBe(before)
  })

  test("a DID document whose PDS is http://10.0.0.1 answers 400 without a request to that host", async () => {
    const { answer, seen } = await begin("dave.example.com")
    expect(refusal(answer)).toEqual([...UNRESOLVED])
    expect(seen.map((entry) => entry.host)).toEqual(["dave.example.com", "plc.directory"])
  })

  test("a stub that answers 302 is a failure, and its Location is never fetched", async () => {
    const { answer, seen } = await begin("moved.example.com")
    expect(refusal(answer)).toEqual([...UNRESOLVED])
    expect(seen.map((entry) => entry.host)).toEqual(["moved.example.com"])
  })

  test("a URL from a remote document longer than 2048 characters answers 400 before it is fetched or sealed", async () => {
    const pds = await begin("longpds.example.com")
    expect(refusal(pds.answer)).toEqual([...UNRESOLVED])
    expect(pds.seen.map((entry) => entry.host)).toEqual(["longpds.example.com", "plc.directory"])
    const token = await begin("long.example.com")
    expect(refusal(token.answer)).toEqual([...UNRESOLVED])
    expect(token.seen.map((entry) => `${entry.host}${entry.path.split("?")[0]}`).at(-1)).toBe(
      "auth3.example.com/.well-known/oauth-authorization-server",
    )
    expect(token.answer).not.toBeInstanceOf(Response)
  })

  test("a body above 64 KB is a failure", async () => {
    expect(refusal((await begin("big.example.com")).answer)).toEqual([...UNRESOLVED])
  })

  test("an authorization server whose metadata issuer is not its origin answers 400 before the pushed request", async () => {
    const { answer, seen } = await begin("eve.example.com")
    expect(refusal(answer)).toEqual([...UNRESOLVED])
    expect(seen.map((entry) => `${entry.host}${entry.path}`).at(-1)).toBe(
      "auth2.example.com/.well-known/oauth-authorization-server",
    )
  })

  test("the preset's host check runs before each fetch, and a host it refuses is never fetched", async () => {
    checkedHosts.length = 0
    await begin("alice.example.com")
    expect(checkedHosts).toEqual([
      "alice.example.com",
      "plc.directory",
      "pds.example.com",
      "auth.example.com",
      "auth.example.com",
      "auth.example.com",
    ])
    refusedHosts.add("pds.example.com")
    try {
      const { answer, seen } = await begin("alice.example.com")
      expect(refusal(answer)).toEqual([...UNRESOLVED])
      expect(seen.map((entry) => entry.host)).toEqual(["alice.example.com", "plc.directory"])
    } finally {
      refusedHosts.clear()
    }
  })

  test("the client metadata: client_id is its own URL, the routes are the redirect_uris, the scopes of every call, and the call's fields but the fixed three", () => {
    expect(metadataOf(APP, ["/auth/bluesky", "/auth/atproto"])).toEqual({
      client_id: CLIENT_ID,
      client_name: "Hamur test",
      client_uri: APP,
      redirect_uris: [REDIRECT, `${APP}/auth/atproto`],
      scope: "atproto transition:generic",
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      application_type: "web",
      token_endpoint_auth_method: "none",
      dpop_bound_access_tokens: true,
    })
  })

  test("a scope or clientMetadata of the wrong type throws when the handler is defined", () => {
    const onSuccess = () => undefined
    expect(() => oauthAtproto({ scope: "atproto" as unknown as string[], onSuccess })).toThrow(
      "oauthAtproto scope must be an array of strings",
    )
    expect(() => oauthAtproto({ clientMetadata: [] as unknown as Partial<AtprotoClientMetadata>, onSuccess })).toThrow(
      "oauthAtproto clientMetadata must be an object",
    )
  })
})
