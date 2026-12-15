import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { diagnostic } from "hamur/kit"
import { env } from "hamur"
import { signJWT, verifyJWT } from "hamur/server"
import { setEnvValues } from "../../../../../hamur/src/runtime/env.ts"
import {
  APP,
  event,
  fixture,
  mockAuthTemplates,
  providerStub,
  run,
  start,
  type Body,
  type Seen,
} from "../../../../test/oauth.ts"
import { OAUTH_PROVIDERS } from "./catalog.ts"
import type { OAuthPreset, OAuthPresetOptions } from "./preset.ts"

const credentials = (name: string): Record<string, string> =>
  Object.fromEntries(
    OAUTH_PROVIDERS[name]!.secrets.filter((key) => key === "clientId" || key === "clientSecret").map((key) => [
      key,
      `${name}-${key === "clientId" ? "id" : "secret"}`,
    ]),
  )
const TEMPLATES: Record<string, Record<string, unknown>> = Object.fromEntries(
  Object.keys(OAUTH_PROVIDERS).map((name) => [name, credentials(name)]),
)
Object.assign(TEMPLATES.gitlab!, { baseURL: "https://gitlab.example.com/" })
Object.assign(TEMPLATES.microsoft!, { tenant: "organizations" })
mockAuthTemplates(TEMPLATES)

type Make = (options: OAuthPresetOptions & Record<string, unknown>) => Body
async function load(name: string): Promise<{ record: OAuthPreset<any>; make: Make }> {
  const module = (await import(`./${name}.ts`)) as Record<string, unknown>
  return { record: module[name] as OAuthPreset<any>, make: module[`oauth${OAUTH_PROVIDERS[name]!.label}`] as Make }
}

const echo = { onSuccess: (_event: unknown, result: { user: unknown; tokens: unknown }) => Response.json(result) }
const data = (profile: any) => profile.data
const B2C = { tenant: "contoso", policy: "B2C_1_signupsignin" }
const first = (profile: any) => profile.data[0]

/** name, options of the call, the authorize URL, the scope parameter, whether PKCE is sent, the user of the recorded profile when it is not the profile. */
const cases: Array<[string, Record<string, unknown>, string, string | null, boolean, ((profile: any) => unknown)?]> = [
  ["github", {}, "https://github.com/login/oauth/authorize", null, true],
  ["google", {}, "https://accounts.google.com/o/oauth2/v2/auth", "openid email profile", true],
  ["microsoft", {}, "https://login.microsoftonline.com/organizations/oauth2/v2.0/authorize", "User.Read", true],
  ["discord", {}, "https://discord.com/oauth2/authorize", "identify email", true],
  ["gitlab", {}, "https://gitlab.example.com/oauth/authorize", "read_user", true],
  ["atlassian", {}, "https://auth.atlassian.com/authorize", "read:me", true],
  ["auth0", { domain: "example.us.auth0.com" }, "https://example.us.auth0.com/authorize", "openid profile email", true],
  [
    "authentik",
    { domain: "auth.example.com" },
    "https://auth.example.com/application/o/authorize/",
    "openid profile email",
    true,
  ],
  ["battledotnet", {}, "https://oauth.battle.net/authorize", "openid", true],
  ["box", {}, "https://account.box.com/api/oauth2/authorize", null, true],
  ["dropbox", {}, "https://www.dropbox.com/oauth2/authorize", "account_info.read", true],
  ["facebook", {}, "https://www.facebook.com/dialog/oauth", "public_profile email", true],
  ["gitea", {}, "https://gitea.com/login/oauth/authorize", "read:user", true],
  ["heroku", {}, "https://id.heroku.com/oauth/authorize", "identity", true],
  [
    "keycloak",
    { serverURL: "https://sso.example.com/", realm: "main" },
    "https://sso.example.com/realms/main/protocol/openid-connect/auth",
    "openid",
    true,
  ],
  ["kick", {}, "https://id.kick.com/oauth/authorize", "user:read", true, first],
  ["line", {}, "https://access.line.me/oauth2/v2.1/authorize", "openid profile", true],
  ["linear", {}, "https://linear.app/oauth/authorize", "read", true, (profile) => profile.data.viewer],
  ["linkedin", {}, "https://www.linkedin.com/oauth/v2/authorization", "openid profile email", false],
  ["mastodon", { baseURL: "https://fosstodon.org" }, "https://fosstodon.org/oauth/authorize", "read:accounts", true],
  [
    "okta",
    { domain: "example.okta.com" },
    "https://example.okta.com/oauth2/v1/authorize",
    "openid profile email",
    true,
  ],
  [
    "ory",
    { domain: "https://acme.projects.oryapis.com" },
    "https://acme.projects.oryapis.com/oauth2/auth",
    "openid email",
    true,
  ],
  ["osu", {}, "https://osu.ppy.sh/oauth/authorize", "identify", true],
  ["paypal", {}, "https://www.paypal.com/signin/authorize", "openid profile email", true],
  ["polar", {}, "https://polar.sh/oauth2/authorize", "openid email", true],
  ["riotgames", {}, "https://auth.riotgames.com/authorize", "openid", true],
  ["roblox", {}, "https://apis.roblox.com/oauth/v1/authorize", "openid profile", true],
  ["salesforce", {}, "https://login.salesforce.com/services/oauth2/authorize", "openid profile email", true],
  ["seznam", {}, "https://login.szn.cz/api/v1/oauth/auth", "identity", true],
  ["slack", {}, "https://slack.com/openid/connect/authorize", "openid email profile", true],
  ["spotify", {}, "https://accounts.spotify.com/authorize", "user-read-email", true],
  ["twitch", {}, "https://id.twitch.tv/oauth2/authorize", "user:read:email", true, first],
  ["x", {}, "https://x.com/i/oauth2/authorize", "users.read tweet.read", true, data],
  ["yandex", {}, "https://oauth.yandex.com/authorize", "login:info login:email", true],
  [
    "zendesk",
    { subdomain: "example" },
    "https://example.zendesk.com/oauth/authorizations/new",
    "read",
    true,
    (profile) => profile.user,
  ],
  [
    "zitadel",
    { domain: "example.zitadel.cloud" },
    "https://example.zitadel.cloud/oauth/v2/authorize",
    "openid profile email",
    true,
  ],
  [
    "azureb2c",
    B2C,
    "https://contoso.b2clogin.com/contoso.onmicrosoft.com/B2C_1_signupsignin/oauth2/v2.0/authorize",
    "openid offline_access azureb2c-id",
    true,
  ],
  [
    "cloudflare",
    { teamName: "example", clientId: "cloudflare-id" },
    "https://example.cloudflareaccess.com/cdn-cgi/access/sso/oidc/cloudflare-id/authorization",
    "openid email profile",
    true,
  ],
  [
    "cognito",
    { domain: "example.auth.us-east-1.amazoncognito.com" },
    "https://example.auth.us-east-1.amazoncognito.com/oauth2/authorize",
    "openid email profile",
    true,
  ],
  ["hubspot", {}, "https://app.hubspot.com/oauth/authorize", "oauth", false],
  ["instagram", {}, "https://www.instagram.com/oauth/authorize", "instagram_business_basic", false, first],
  ["livechat", {}, "https://accounts.livechat.com/", null, true],
  [
    "shopifyCustomer",
    { shopId: "12345" },
    "https://shopify.com/authentication/12345/oauth/authorize",
    "openid email customer-account-api:full",
    true,
    (profile) => profile.data.customer,
  ],
  ["strava", {}, "https://www.strava.com/oauth/authorize", "read", true],
  ["tiktok", {}, "https://www.tiktok.com/v2/auth/authorize/", "user.info.basic", false, (profile) => profile.data.user],
  ["vk", {}, "https://id.vk.com/authorize", "vkid.personal_info email", true, (profile) => profile.user],
  ["wechat", {}, "https://open.weixin.qq.com/connect/qrconnect", "snsapi_login", false],
  ["workos", {}, "https://api.workos.com/user_management/authorize", null, true, (profile) => profile.user],
  [
    "xsuaa",
    { domain: "example.authentication.eu10.hana.ondemand.com" },
    "https://example.authentication.eu10.hana.ondemand.com/oauth/authorize",
    "openid",
    true,
  ],
]

/** The client id parameter of a provider that does not call it `client_id`. */
const ID_PARAM: Record<string, string> = { tiktok: "client_key", wechat: "appid" }

describe("each preset's authorize URL, default scopes and user mapping", () => {
  for (const [name, options, authorize, scope, pkce, expected] of cases) {
    test(`${name}: the start redirects to its authorize URL with its default scopes, and maps its recorded profile`, async () => {
      const { record, make } = await load(name)
      const { location, cookie } = await start(make({ ...echo, ...options }), `/auth/${name}`)
      expect(`${location.origin}${location.pathname}`).toBe(authorize)
      expect(Object.fromEntries(location.searchParams)).toMatchObject({
        [ID_PARAM[name] ?? "client_id"]: `${name}-id`,
        redirect_uri: `${APP}/auth/${name}`,
        response_type: "code",
      })
      expect(location.searchParams.get("scope")).toBe(scope)
      expect(location.searchParams.get("code_challenge_method")).toBe(pkce ? "S256" : null)
      expect(cookie).toMatch(/^__Host-hamur-oauth-[0-9a-f]{16}=/)
      const profile = await fixture(name)
      expect(await record.record(options).mapUser(profile, profile as never)).toEqual(
        (expected ? expected(profile) : profile) as object,
      )
    })
  }

  test("every preset of the catalog but apple and steam has a case above", () => {
    expect(
      Object.keys(OAUTH_PROVIDERS)
        .filter((name) => !["apple", "steam"].includes(name))
        .sort(),
    ).toEqual(cases.map(([name]) => name).sort())
  })

  test("apple: a form_post start to Apple with name and email, no PKCE", async () => {
    const { make } = await load("apple")
    const { location } = await start(
      make({ ...echo, teamId: "TEAM", keyId: "KEY", clientId: "com.example.web" }),
      "/auth/apple",
    )
    expect(`${location.origin}${location.pathname}`).toBe("https://appleid.apple.com/auth/authorize")
    expect(Object.fromEntries(location.searchParams)).toMatchObject({
      client_id: "com.example.web",
      scope: "name email",
      response_mode: "form_post",
      response_type: "code",
    })
    expect(location.searchParams.has("code_challenge")).toBe(false)
  })

  test("the call's options win over auth.oauth, which wins over the defaults", async () => {
    const { record, make } = await load("microsoft")
    const { location } = await start(
      make({ ...echo, tenant: "contoso.onmicrosoft.com", scope: ["openid"], clientId: "given-id" }),
      "/auth/microsoft",
    )
    expect(location.href).toStartWith(
      "https://login.microsoftonline.com/contoso.onmicrosoft.com/oauth2/v2.0/authorize?",
    )
    expect([location.searchParams.get("client_id"), location.searchParams.get("scope")]).toEqual(["given-id", "openid"])
    expect(record.record({}).authorizationURL).toBe("https://login.microsoftonline.com/common/oauth2/v2.0/authorize")
    expect((await load("gitlab")).record.record({}).userURL).toBe("https://gitlab.com/api/v4/user")
  })

  test("a preset whose URLs need a key throws when it is defined without it", async () => {
    const needs: Array<[string, string]> = [
      ["auth0", "domain"],
      ["keycloak", "serverURL"],
      ["okta", "domain"],
      ["zendesk", "subdomain"],
    ]
    for (const [name, key] of needs) {
      const { make } = await load(name)
      expect(() => make(echo)).toThrow(
        `@hamur/auth: oauth${OAUTH_PROVIDERS[name]!.label} needs auth.oauth.${name}.${key}`,
      )
    }
  })

  test("a client id that is unset at the first request throws the missing client id message naming the config key", async () => {
    const { make } = await load("github")
    const saved = TEMPLATES.github
    TEMPLATES.github = {}
    try {
      const error = await run(make(echo), event("/auth/github"))
      expect((error as Error).message).toBe(
        diagnostic({ code: "HAMUR_E5111", message: "@hamur/auth: oauthGitHub needs auth.oauth.github.clientId" }, {}),
      )
      setEnvValues({})
      const unset = await run(make({ ...echo, clientId: env("GH_ID") }), event("/auth/github"))
      expect((unset as Error).message).toBe(
        diagnostic(
          "HAMUR_E2222",
          '@hamur/auth: oauthGitHub auth.oauth.github.clientId reads env "GH_ID", which is not set',
        ),
      )
      setEnvValues({ GH_ID: "from-env" })
      const { location } = await start(make({ ...echo, clientId: env("GH_ID") }), "/auth/github")
      expect(location.searchParams.get("client_id")).toBe("from-env")
    } finally {
      setEnvValues({})
      TEMPLATES.github = saved!
    }
  })

  test("an empty clientId or clientSecret in the call is unset: auth.oauth is read", async () => {
    const { make } = await load("github")
    const { location } = await start(make({ ...echo, clientId: "", clientSecret: "" }), "/auth/github")
    expect(location.searchParams.get("client_id")).toBe("github-id")
  })

  test("a key the preset does not take throws when the handler is defined, as auth.oauth does at build", async () => {
    const refusals: Array<[string, Record<string, unknown>, string]> = [
      [
        "apple",
        { clientSecret: "s" },
        '@hamur/auth: oauthApple has no "clientSecret" (it takes: clientId, privateKey, redirectURL, teamId, keyId)',
      ],
      ["vk", { clientSecret: "s" }, '@hamur/auth: oauthVK has no "clientSecret" (it takes: clientId, redirectURL)'],
      [
        "github",
        { tenant: "x" },
        '@hamur/auth: oauthGitHub has no "tenant" (it takes: clientId, clientSecret, redirectURL)',
      ],
    ]
    for (const [name, options, message] of refusals) {
      const { make } = await load(name)
      expect(() => make({ ...echo, ...options })).toThrow(diagnostic({ code: "HAMUR_E5132", message }, {}))
    }
    type Takes<F extends (options: never) => unknown, K extends string> = K extends keyof Parameters<F>[0]
      ? true
      : false
    const secretTaken: [
      Takes<typeof import("./apple.ts").oauthApple, "clientSecret">,
      Takes<typeof import("./vk.ts").oauthVK, "clientSecret">,
      Takes<typeof import("./steam.ts").oauthSteam, "clientSecret">,
      Takes<typeof import("./github.ts").oauthGitHub, "clientSecret">,
    ] = [false, false, false, true]
    expect(secretTaken).toEqual([false, false, false, true])
    const { oauthSteam } = await import("./steam.ts")
    expect(() => oauthSteam({ onSuccess: () => undefined, clientSecret: "s" } as never)).toThrow(
      '@hamur/auth: oauthSteam has no "clientSecret" (it takes: redirectURL)',
    )
  })
})

/** `<method> <host><path>` of each provider endpoint the stub answers. */
const TOKEN = new Set([
  "POST github.com/login/oauth/access_token",
  "POST oauth2.googleapis.com/token",
  "POST api.dropboxapi.com/oauth2/token",
  "POST id.heroku.com/oauth/token",
  "POST id.kick.com/oauth/token",
  "POST api.linear.app/oauth/token",
  "POST id.twitch.tv/oauth2/token",
  "POST slack.com/api/openid.connect.token",
  "POST oauth.yandex.com/token",
  "POST open.tiktokapis.com/v2/oauth/token/",
  "POST id.vk.com/oauth2/auth",
])
const USER: Record<string, string> = {
  "GET api.github.com/user": "github",
  "GET openidconnect.googleapis.com/v1/userinfo": "google",
  "POST api.dropboxapi.com/2/users/get_current_account": "dropbox",
  "GET api.heroku.com/account": "heroku",
  "GET api.kick.com/public/v1/users": "kick",
  "POST api.linear.app/graphql": "linear",
  "GET api.twitch.tv/helix/users": "twitch",
  "GET open.tiktokapis.com/v2/user/info/": "tiktok",
}

describe("full flows against a Bun.serve stub provider", () => {
  let stub: ReturnType<typeof providerStub>
  let slackFails = false
  let appleKeys: {
    sign: CryptoKeyPair
    idToken: CryptoKeyPair
    pem: string
    jwk: JsonWebKey & { kid: string; use: string }
  }

  beforeAll(async () => {
    const sign = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
      "sign",
      "verify",
    ])) as CryptoKeyPair
    const idToken = (await crypto.subtle.generateKey(
      { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
      true,
      ["sign", "verify"],
    )) as CryptoKeyPair
    const der = Buffer.from(await crypto.subtle.exportKey("pkcs8", sign.privateKey)).toString("base64")
    const pem = `-----BEGIN PRIVATE KEY-----\n${der.match(/.{1,64}/g)!.join("\n")}\n-----END PRIVATE KEY-----\n`
    appleKeys = {
      sign,
      idToken,
      pem,
      jwk: { ...(await crypto.subtle.exportKey("jwk", idToken.publicKey)), kid: "apple-1", alg: "RS256", use: "sig" },
    }
    const appleClaims = (await fixture<{ claims: Record<string, unknown> }>("apple")).claims

    stub = providerStub(async (seen: Seen) => {
      const route = `${seen.method} ${seen.host}${seen.path.split("?")[0]}`
      const code = new URLSearchParams(seen.body).get("code")
      if (TOKEN.has(route))
        return code === "good"
          ? Response.json({ access_token: "tok-1", token_type: "bearer" })
          : Response.json({ error: "bad_verification_code" }, { status: 400 })
      if (USER[route])
        return seen.headers.get("authorization") === "Bearer tok-1"
          ? Response.json(await fixture(USER[route]))
          : new Response(null, { status: 401 })
      if (route === "POST appleid.apple.com/auth/token") {
        const { iss: _iss, aud: _aud, ...claims } = appleClaims
        const audience = code === "other-aud" ? "com.example.other" : "com.example.web"
        const idToken = await signJWT(claims, appleKeys.idToken.privateKey, {
          alg: "RS256",
          kid: "apple-1",
          issuer: "https://appleid.apple.com",
          audience,
          expiresIn: 600,
        })
        return Response.json({ access_token: "tok-1", token_type: "bearer", id_token: idToken })
      }
      if (route === "GET appleid.apple.com/auth/keys") return Response.json({ keys: [appleKeys.jwk] })
      if (route === "GET contoso.b2clogin.com/contoso.onmicrosoft.com/B2C_1_signupsignin/discovery/v2.0/keys")
        return Response.json({ keys: [appleKeys.jwk] })
      if (route === "POST contoso.b2clogin.com/contoso.onmicrosoft.com/B2C_1_signupsignin/oauth2/v2.0/token") {
        const { iss, aud: _aud, ...claims } = await fixture<Record<string, unknown>>("azureb2c")
        const issuer = code === "other-iss" ? "https://evil.test/775527ff/v2.0/" : (iss as string)
        const idToken = await signJWT(claims, appleKeys.idToken.privateKey, {
          alg: "RS256",
          kid: "apple-1",
          issuer,
          audience: "azureb2c-id",
          expiresIn: 600,
        })
        // B2C answers an access_token only for a resource scope, here the client id the preset adds at the start.
        if (code === "id-only")
          return Response.json({
            id_token: idToken,
            token_type: "Bearer",
            not_before: 1762992000,
            id_token_expires_in: 3600,
            profile_info: "eyJ2ZXIiOiIxLjAifQ",
          })
        return Response.json({
          access_token: "tok-1",
          token_type: "Bearer",
          not_before: 1762992000,
          expires_in: 3600,
          scope: "azureb2c-id offline_access",
          id_token: idToken,
          refresh_token: "AAQfQmvuDy8WtUv",
        })
      }
      if (route === "POST slack.com/api/openid.connect.userInfo") {
        if (seen.headers.get("authorization") !== "Bearer tok-1")
          return Response.json({ ok: false, error: "not_authed" })
        return Response.json(slackFails ? { ok: false, error: "invalid_auth" } : await fixture("slack"))
      }
      if (route === "GET login.yandex.ru/info")
        return seen.headers.get("authorization") === "OAuth tok-1"
          ? Response.json(await fixture("yandex"))
          : new Response(null, { status: 401 })
      if (route === "POST api.instagram.com/oauth/access_token")
        return Response.json({
          data: [{ access_token: "tok-1", user_id: "17841405822304914", permissions: "instagram_business_basic" }],
        })
      if (route === "GET graph.instagram.com/me")
        return new URLSearchParams(seen.path.split("?")[1]).get("access_token") === "tok-1"
          ? Response.json(await fixture("instagram"))
          : new Response(null, { status: 401 })
      if (route === "POST api.workos.com/user_management/authenticate") return Response.json(await fixture("workos"))
      if (route === "GET api.weixin.qq.com/sns/oauth2/access_token") {
        return new URLSearchParams(seen.path.split("?")[1]).get("code") === "good"
          ? Response.json({
              access_token: "tok-1",
              expires_in: 7200,
              openid: "OPENID-oLVPpjqs9BhvzwPj5A-vTYAX3GLc",
              scope: "snsapi_login",
            })
          : Response.json({ errcode: 40029, errmsg: "invalid code" })
      }
      if (route === "GET api.weixin.qq.com/sns/userinfo") return Response.json(await fixture("wechat"))
      if (route === "POST id.vk.com/oauth2/user_info")
        return new URLSearchParams(seen.body).get("access_token") === "tok-1"
          ? Response.json(await fixture("vk"))
          : Response.json({ error: "invalid_token" }, { status: 401 })
      return new Response(null, { status: 404 })
    })
  })
  afterAll(() => stub?.stop())

  async function flow(name: string, options: Record<string, unknown> = {}) {
    const { make } = await load(name)
    const handler = make({ ...echo, ...options })
    const { location, cookie } = await start(handler, `/auth/${name}`)
    const before = stub.seen.length
    const at = event(`/auth/${name}?code=good&state=${location.searchParams.get("state")}`, { headers: { cookie } })
    const answer = await run(handler, at)
    return { location, at, answer, seen: stub.seen.slice(before) }
  }

  test("github: the token request posts the client id, secret and verifier; the user request sends a User-Agent; onSuccess gets the profile", async () => {
    const { location, at, answer, seen } = await flow("github")
    expect(await (answer as Response).json()).toEqual({
      user: await fixture("github"),
      tokens: { access_token: "tok-1", token_type: "bearer" },
    })
    const [token, user] = seen
    const body = new URLSearchParams(token!.body)
    expect([
      token!.host,
      body.get("client_id"),
      body.get("client_secret"),
      body.get("redirect_uri"),
      token!.headers.get("authorization"),
    ]).toEqual(["github.com", "github-id", "github-secret", `${APP}/auth/github`, null])
    expect(new Bun.CryptoHasher("sha256").update(body.get("code_verifier")!).digest("base64url")).toBe(
      location.searchParams.get("code_challenge")!,
    )
    expect([user!.host, user!.path, user!.headers.get("user-agent"), user!.headers.get("accept")]).toEqual([
      "api.github.com",
      "/user",
      "hamur-auth",
      "application/vnd.github+json",
    ])
    expect(
      at.response.headers.getSetCookie().find((line) => line.startsWith("__Host-hamur-oauth-08cd8795e41c13e4=")),
    ).toContain("Max-Age=0")
  })

  test("google: a full flow ends in onSuccess with the userinfo; a refused code answers 401", async () => {
    const { answer } = await flow("google")
    expect(((await (answer as Response).json()) as { user: unknown }).user).toEqual(await fixture("google"))
    const { make } = await load("google")
    const { location, cookie } = await start(make(echo), "/auth/google")
    const refused = await run(
      make(echo),
      event(`/auth/google?code=bad&state=${location.searchParams.get("state")}`, { headers: { cookie } }),
    )
    expect([(refused as { status: number }).status, (refused as Error).message]).toEqual([
      401,
      "OAuth token request failed",
    ])
  })

  test("the presets with a user request of their own send its method and headers, and unwrap the user", async () => {
    const checks: Record<string, (user: Seen) => unknown[]> = {
      dropbox: (user) => [user.method, user.body],
      heroku: (user) => [user.method, user.headers.get("accept")],
      kick: (user) => [user.method],
      linear: (user) => [
        user.method,
        user.headers.get("content-type"),
        (JSON.parse(user.body) as { query: string }).query.includes("viewer"),
      ],
      twitch: (user) => [user.method, user.headers.get("client-id")],
    }
    const wanted: Record<string, unknown[]> = {
      dropbox: ["POST", ""],
      heroku: ["GET", "application/vnd.heroku+json; version=3"],
      kick: ["GET"],
      linear: ["POST", "application/json", true],
      twitch: ["GET", "twitch-id"],
    }
    for (const name of Object.keys(checks)) {
      const { answer, seen } = await flow(name)
      const profile = await fixture(name)
      const { user } = (await (answer as Response).json()) as { user: unknown }
      const expected = cases.find(([entry]) => entry === name)![5]
      expect(user, name).toEqual((expected ? expected(profile) : profile) as object)
      expect(checks[name]!(seen[1]!), name).toEqual(wanted[name]!)
    }
  })

  test("tiktok sends client_key, not client_id, at the start and in the token body, and comma-joins its scopes", async () => {
    const { location, answer, seen } = await flow("tiktok", { scope: ["user.info.basic", "user.info.profile"] })
    expect([
      location.searchParams.get("client_key"),
      location.searchParams.has("client_id"),
      location.searchParams.get("scope"),
    ]).toEqual(["tiktok-id", false, "user.info.basic,user.info.profile"])
    const body = new URLSearchParams(seen[0]!.body)
    expect([body.get("client_key"), body.get("client_secret"), body.has("client_id")]).toEqual([
      "tiktok-id",
      "tiktok-secret",
      false,
    ])
    expect(((await (answer as Response).json()) as { user: unknown }).user).toEqual(
      ((await fixture("tiktok")) as any).data.user,
    )
  })

  test("slack posts the token to openid.connect.userInfo, and its 200 { ok: false } answers 401, not a user", async () => {
    const good = await flow("slack")
    expect(((await (good.answer as Response).json()) as { user: unknown }).user).toEqual(await fixture("slack"))
    expect(good.seen[1]!.method).toBe("POST")
    slackFails = true
    try {
      const { answer } = await flow("slack")
      expect([(answer as { status: number }).status, (answer as Error).message]).toEqual([
        401,
        "OAuth token request failed",
      ])
    } finally {
      slackFails = false
    }
  })

  test("yandex reads login.yandex.ru/info with Authorization: OAuth <token>", async () => {
    const { answer, seen } = await flow("yandex")
    expect([seen[1]!.path, seen[1]!.headers.get("authorization")]).toEqual(["/info?format=json", "OAuth tok-1"])
    expect(((await (answer as Response).json()) as { user: unknown }).user).toEqual(await fixture("yandex"))
  })

  test("instagram takes the token out of its data wrapper and reads /me with the access_token parameter", async () => {
    const { answer, seen } = await flow("instagram")
    const query = new URLSearchParams(seen[1]!.path.split("?")[1])
    expect([query.get("access_token"), query.get("fields"), seen[1]!.headers.get("authorization")]).toEqual([
      "tok-1",
      "user_id,username,name,account_type,profile_picture_url",
      null,
    ])
    const { user, tokens } = (await (answer as Response).json()) as { user: unknown; tokens: unknown }
    expect(user).toEqual(((await fixture("instagram")) as any).data[0])
    expect(tokens).toEqual({
      access_token: "tok-1",
      user_id: "17841405822304914",
      permissions: "instagram_business_basic",
    })
  })

  test("strava comma-joins its scopes", async () => {
    const { make } = await load("strava")
    const { location } = await start(make({ ...echo, scope: ["read", "activity:read"] }), "/auth/strava")
    expect(location.searchParams.get("scope")).toBe("read,activity:read")
  })

  test("vk sends the callback's device_id and state with the code and no secret, then posts the token to user_info", async () => {
    const { make } = await load("vk")
    const handler = make(echo)
    const { location, cookie } = await start(handler, "/auth/vk")
    const state = location.searchParams.get("state")!
    const before = stub.seen.length
    const answer = await run(
      handler,
      event(`/auth/vk?code=good&state=${state}&device_id=dev-1&type=code_v2`, { headers: { cookie } }),
    )
    const [token, user] = stub.seen.slice(before)
    const body = new URLSearchParams(token!.body)
    expect([
      body.get("device_id"),
      body.get("state"),
      body.get("client_id"),
      body.has("client_secret"),
      body.has("code_verifier"),
    ]).toEqual(["dev-1", state, "vk-id", false, true])
    expect(Object.fromEntries(new URLSearchParams(user!.body))).toEqual({ client_id: "vk-id", access_token: "tok-1" })
    expect(((await (answer as Response).json()) as { user: unknown }).user).toEqual(((await fixture("vk")) as any).user)
  })

  test("wechat starts at the QR page with appid and #wechat_redirect, exchanges the code by GET, and reads sns/userinfo with the openid", async () => {
    const { location, answer, seen } = await flow("wechat")
    expect([location.hash, location.searchParams.get("appid"), location.searchParams.has("client_id")]).toEqual([
      "#wechat_redirect",
      "wechat-id",
      false,
    ])
    const [token, user] = seen
    expect([token!.method, Object.fromEntries(new URLSearchParams(token!.path.split("?")[1]))]).toEqual([
      "GET",
      { appid: "wechat-id", secret: "wechat-secret", code: "good", grant_type: "authorization_code" },
    ])
    expect(Object.fromEntries(new URLSearchParams(user!.path.split("?")[1]))).toEqual({
      access_token: "tok-1",
      openid: "OPENID-oLVPpjqs9BhvzwPj5A-vTYAX3GLc",
    })
    expect(((await (answer as Response).json()) as { user: unknown }).user).toEqual(await fixture("wechat"))
    const { make } = await load("wechat")
    const again = await start(make(echo), "/auth/wechat")
    const refused = await run(
      make(echo),
      event(`/auth/wechat?code=bad&state=${again.location.searchParams.get("state")}`, {
        headers: { cookie: again.cookie },
      }),
    )
    expect((refused as Error).message).toBe("OAuth token request failed")
  })

  test("workos takes the user from the authenticate answer, with no user request", async () => {
    const { answer, seen } = await flow("workos")
    expect(seen.length).toBe(1)
    expect(((await (answer as Response).json()) as { user: unknown }).user).toEqual(
      ((await fixture("workos")) as any).user,
    )
  })

  test("azureb2c verifies the id_token against the policy's keys and requires an issuer on the tenant's b2clogin host", async () => {
    const { make } = await load("azureb2c")
    const handler = make({ ...echo, ...B2C })
    const exchange = async (code: string) => {
      const { location, cookie } = await start(handler, "/auth/azureb2c")
      return run(
        handler,
        event(`/auth/azureb2c?code=${code}&state=${location.searchParams.get("state")}`, { headers: { cookie } }),
      )
    }
    const { user } = (await ((await exchange("good")) as Response).json()) as { user: Record<string, unknown> }
    const { iss, sub, emails } = await fixture<Record<string, unknown>>("azureb2c")
    expect(user).toMatchObject({ iss, sub, emails, aud: "azureb2c-id" })
    const wrong = await exchange("other-iss")
    expect([(wrong as { status: number }).status, (wrong as Error).message]).toEqual([401, "Invalid ID token: iss"])
    const idOnly = await exchange("id-only")
    expect([(idOnly as { status: number }).status, (idOnly as Error).message]).toEqual([
      401,
      "OAuth token request failed",
    ])
    const { location } = await start(make({ ...echo, ...B2C, scope: ["openid"] }), "/auth/azureb2c")
    expect(location.searchParams.get("scope")).toBe("openid")
  })

  test("cloudflare needs its client id as text, since it is part of the URLs", async () => {
    const { make } = await load("cloudflare")
    expect(() => make({ ...echo, teamName: "example", clientId: env("CF_ID") })).toThrow(
      "@hamur/auth: oauthCloudflare needs auth.oauth.cloudflare.clientId as text: Cloudflare Access puts it in its URLs",
    )
  })

  test("apple: the posted callback sends an ES256 client secret that verifies with the public key, and maps the verified ID token with the posted name", async () => {
    const { make } = await load("apple")
    const handler = make({
      ...echo,
      teamId: "TEAM123456",
      keyId: "KEY1234567",
      clientId: "com.example.web",
      privateKey: appleKeys.pem,
    })
    const userField = (await fixture<{ user: string }>("apple")).user
    const post = async (code: string) => {
      const { location, cookie } = await start(handler, "/auth/apple")
      const form = new URLSearchParams({ code, state: location.searchParams.get("state")!, user: userField })
      const before = stub.seen.length
      const answer = await run(
        handler,
        event("/auth/apple", {
          method: "POST",
          headers: { cookie, "content-type": "application/x-www-form-urlencoded" },
          body: form.toString(),
        }),
      )
      return { answer, token: stub.seen.slice(before).find((seen) => seen.path === "/auth/token")! }
    }
    const { answer, token } = await post("good")
    const sent = new URLSearchParams(token.body)
    expect([sent.get("client_id"), sent.has("code_verifier")]).toEqual(["com.example.web", false])
    const secret = sent.get("client_secret")!
    const claims = await verifyJWT(secret, appleKeys.sign.publicKey, {
      algorithms: ["ES256"],
      issuer: "TEAM123456",
      audience: "https://appleid.apple.com",
      subject: "com.example.web",
    })
    expect(claims.exp! - claims.iat!).toBe(3600)
    expect(JSON.parse(atob(secret.split(".")[0]!.replace(/-/g, "+").replace(/_/g, "/")))).toMatchObject({
      alg: "ES256",
      kid: "KEY1234567",
    })
    const { claims: expected } = await fixture<{ claims: Record<string, unknown> }>("apple")
    const { user } = (await (answer as Response).json()) as { user: Record<string, unknown> }
    expect(user).toMatchObject({ ...expected, name: { firstName: "Ada", lastName: "Lovelace" } })

    const second = await post("good")
    expect(new URLSearchParams(second.token.body).get("client_secret")).toBe(secret)

    const wrong = await post("other-aud")
    expect([(wrong.answer as { status: number }).status, (wrong.answer as Error).message]).toEqual([
      401,
      "Invalid ID token: aud",
    ])
  })

  test("a flow cookie of one provider is refused by another provider's handler on the same route", async () => {
    const github = await load("github")
    const gitlab = await load("gitlab")
    const { location, cookie } = await start(github.make(echo), "/auth/github")
    const refused = await run(
      gitlab.make(echo),
      event(`/auth/github?code=good&state=${location.searchParams.get("state")}`, { headers: { cookie } }),
    )
    expect((refused as Error).message).toBe("Invalid OAuth state")
  })
})
