import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { diagnostic } from "hamur/kit"
import { join } from "node:path"
import { build } from "../../../../hamur/src/build/build.ts"
import { createContext } from "../../../../hamur/src/build/context.ts"
import {
  createApp,
  linkPackages,
  serveOutput,
  type ServedOutput,
  type FakeApp,
} from "../../../../../tests/utils/app.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../../../hamur/src/config/use.ts"))

const TIMEOUT = 120_000
const KEY = Buffer.from(new Uint8Array(32).fill(9)).toString("base64url")
const CLIENT_ID = "id:+%x"
const CLIENT_SECRET = "se:cr+e%t"

interface Seen {
  path: string
  authorization: string | null
  body: URLSearchParams
}

function startStub(seen: Seen[]): ReturnType<typeof Bun.serve> {
  return Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request) {
      const url = new URL(request.url)
      if (url.pathname === "/token") {
        const body = new URLSearchParams(await request.text())
        seen.push({ path: url.pathname, authorization: request.headers.get("authorization"), body })
        if (body.get("code") === "stall")
          return new Response(
            new ReadableStream({
              start: (controller) => controller.enqueue(new TextEncoder().encode('{"access_token":')),
            }),
            { headers: { "content-type": "application/json" } },
          )
        if (body.get("code") !== "good") return Response.json({ error: "invalid_grant" }, { status: 400 })
        return Response.json({ access_token: "tok-1", token_type: "bearer", scope: "read:user" })
      }
      if (url.pathname === "/user") {
        if (request.headers.get("authorization") !== "Bearer tok-1") return new Response(null, { status: 401 })
        return Response.json({ id: 1, login: "ada" })
      }
      return new Response(null, { status: 404 })
    },
  })
}

function files(stub: string): Record<string, string> {
  const common = (authorize = `${stub}/authorize`) =>
    `authorizationURL: "${authorize}", tokenURL: "${stub}/token", userURL: "${stub}/user", clientId: ${JSON.stringify(CLIENT_ID)}, clientSecret: ${JSON.stringify(CLIENT_SECRET)}`
  const toSession = `async onSuccess(event, { user }) { await setUserSession(event, { user }); }`
  return {
    "app/pages/index.ts": `export default () => "home";`,
    "server/index.ts": `import { defineServer } from "hamur/server";\nexport { custom, github, google, githubEnterprise, iss, sso, ssoPost, corsSso, globalSso, onerror, basic, misuse } from "./oauth.ts";\nexport default defineServer({});\n`,
    "server/oauth.ts": `import { oauthHandler, setUserSession } from "@hamur/auth/server";
import { defineHandler } from "hamur/server";
export const custom = defineHandler({ route: "/auth/custom", method: "GET", raw: true, handler: oauthHandler({ ${common()}, scope: ["read:user", "user:email"], mapUser: (profile) => ({ login: profile.login }), ${toSession} }) });
export const github = defineHandler({ route: "/auth/github", method: "GET", raw: true, handler: oauthHandler({ ${common()}, scope: [], ${toSession} }) });
export const google = defineHandler({ route: "/auth/google", method: "GET", raw: true, handler: oauthHandler({ ${common()}, scope: [], ${toSession} }) });
export const githubEnterprise = defineHandler({ route: "/auth/github-enterprise", method: "GET", raw: true, handler: oauthHandler({ ${common()}, scope: [], ${toSession} }) });
export const iss = defineHandler({ route: "/auth/iss", method: "GET", raw: true, handler: oauthHandler({ ${common()}, scope: [], issuer: "https://issuer.test", ${toSession} }) });
export const sso = defineHandler({ route: "/auth/sso", method: "*", raw: true, handler: oauthHandler({ ${common()}, scope: [], responseMode: "form_post", ${toSession} }) });
export const ssoPost = defineHandler({ route: "/sso/post", method: "*", raw: true, handler: oauthHandler({ ${common("https://idp.test/authorize")}, scope: ["openid"], responseMode: "form_post", ${toSession} }) });
export const corsSso = defineHandler({ route: "/cors/sso", method: "*", raw: true, handler: oauthHandler({ ${common()}, scope: [], responseMode: "form_post", ${toSession} }) });
export const globalSso = defineHandler({ route: "/global/sso", method: "*", raw: true, handler: oauthHandler({ ${common("https://global.idp.test/authorize")}, scope: [], responseMode: "form_post", ${toSession} }) });
export const onerror = defineHandler({ route: "/auth/onerror", method: "GET", raw: true, handler: oauthHandler({ ${common()}, scope: [], onError: (_, error) => Response.json(error), ${toSession} }) });
export const basic = defineHandler({ route: "/auth/basic", method: "GET", raw: true, handler: oauthHandler({ ${common()}, scope: [], onSuccess: (_, { user, tokens }) => new Response(user.login + " " + tokens.access_token) }) });
const base = { authorizationURL: "${stub}/authorize", tokenURL: "${stub}/token", clientId: "c", scope: [], onSuccess: () => undefined };
const attempt = (make) => { try { make(); return "defined"; } catch (error) { return error.code + ": " + error.text; } };
export const misuse = defineHandler({ route: "/misuse", method: "GET", raw: true, handler: () => [
  attempt(() => oauthHandler({ ...base, tokenAuth: "none", pkce: false })),
  attempt(() => oauthHandler({ ...base })),
  attempt(() => oauthHandler({ ...base, tokenAuth: "none" })),
] });
`,
  }
}

describe("oauthHandler against a Bun.serve stub provider", () => {
  let stubOrigin: string
  let stopStub: (() => Promise<void>) | undefined
  let app: FakeApp
  let server: ServedOutput
  const seen: Seen[] = []
  const call = (path: string, init: RequestInit = {}) =>
    fetch(`${server.origin}${path}`, { redirect: "manual", ...init })
  const cookiePair = (response: Response, name: string) =>
    response.headers
      .getSetCookie()
      .find((line) => line.startsWith(`${name}=`))
      ?.split(";")[0]
  const message = async (response: Response) => [
    response.status,
    ((await response.json()) as { message: string }).message,
  ]
  const flowLine = (response: Response) =>
    response.headers.getSetCookie().find((line) => line.startsWith("__Host-hamur-oauth-"))
  const sealOf = (pair: string) => pair.slice(pair.indexOf("=") + 1)

  async function start(
    path: string,
    init: RequestInit = {},
  ): Promise<{ response: Response; location: URL; state: string; cookie: string }> {
    const response = await call(path, init)
    const location = new URL(response.headers.get("location")!)
    return {
      response,
      location,
      state: location.searchParams.get("state")!,
      cookie: flowLine(response)!.split(";")[0]!,
    }
  }

  beforeAll(async () => {
    const stub = startStub(seen)
    stubOrigin = stub.url.origin
    stopStub = () => stub.stop(true)
    app = await createApp(
      files(stubOrigin),
      `import auth from "@hamur/auth";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", use: [auth({ redirect: { home: "/welcome" } })], server: { trustProxy: true, originCheck: { allow: ["https://global.idp.test"] } }, routeRules: { "/sso/**": { originCheck: { allow: ["https://idp.test"] } }, "/cors/**": { cors: true } } }));`,
    )
    await linkPackages(app.root)
    await build(await createContext({ rootDir: app.root }))
    server = await serveOutput(app.root, "bun", { HAMUR_KEY: KEY })
  }, TIMEOUT)
  afterAll(async () => {
    await server?.stop()
    await app?.cleanup()
    await stopStub?.()
  })

  test("the start redirects with S256, a state, the exact redirect_uri and a scoped sealed cookie", async () => {
    const { response, location, state } = await start("/auth/custom")
    expect(response.status).toBe(302)
    expect(`${location.origin}${location.pathname}`).toBe(`${stubOrigin}/authorize`)
    const params = Object.fromEntries(location.searchParams)
    expect(params).toMatchObject({
      response_type: "code",
      client_id: CLIENT_ID,
      redirect_uri: `${server.origin}/auth/custom`,
      scope: "read:user user:email",
      code_challenge_method: "S256",
    })
    expect(state).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(params.code_challenge).toMatch(/^[A-Za-z0-9_-]{43}$/)
    const line = flowLine(response)!
    expect(line).toMatch(
      /^__Host-hamur-oauth-6007951cfc0ff206=[^;]+; Max-Age=600; Path=\/; HttpOnly; Secure; SameSite=Lax$/,
    )
    expect(line).not.toContain(state)
  })

  test("the start on /auth/github sets exactly one __Host-hamur-oauth-08cd8795e41c13e4 cookie: Max-Age=600, Path=/, HttpOnly, Secure, Lax, no Domain", async () => {
    const { response } = await start("/auth/github")
    const lines = response.headers.getSetCookie().filter((line) => line.includes("hamur-oauth"))
    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatch(
      /^__Host-hamur-oauth-08cd8795e41c13e4=[^;]+; Max-Age=600; Path=\/; HttpOnly; Secure; SameSite=Lax$/,
    )
  })

  test("tossing: the attacker's own seal planted as hamur-oauth-<h> or hamur-oauth over https answers 400 before any token request; under the __Host- name it finishes", async () => {
    const https = { "x-forwarded-proto": "https" }
    const attacker = await start("/auth/github", { headers: https })
    expect(attacker.location.searchParams.get("redirect_uri")).toStartWith("https://")
    const seal = sealOf(attacker.cookie)
    const before = seen.length
    for (const planted of [
      `hamur-oauth-08cd8795e41c13e4=${seal}`,
      `hamur-oauth=${seal}`,
      `hamur-oauth=${seal}; hamur-oauth-08cd8795e41c13e4=${seal}`,
    ]) {
      const answer = await call(`/auth/github?code=good&state=${attacker.state}`, {
        headers: { ...https, cookie: planted },
      })
      expect(await message(answer), planted).toEqual([400, "Invalid OAuth state"])
    }
    expect(seen.slice(before)).toEqual([])
    const own = await call(`/auth/github?code=good&state=${attacker.state}`, {
      headers: { ...https, cookie: `__Host-hamur-oauth-08cd8795e41c13e4=${seal}` },
    })
    expect([own.status, own.headers.get("location")]).toEqual([302, "/welcome"])
    expect(seen.slice(before).map((entry) => entry.path)).toEqual(["/token"])
  })

  test("a full flow sends the verifier of the challenge, calls onSuccess with the stub's user, sets the session and deletes the cookie", async () => {
    const { location, state, cookie } = await start("/auth/custom")
    const before = seen.length
    const callback = await call(`/auth/custom?code=good&state=${state}`, { headers: { cookie } })
    expect([callback.status, callback.headers.get("location")]).toEqual([302, "/welcome"])
    const token = seen.slice(before).find((entry) => entry.path === "/token")!
    expect(token.body.get("grant_type")).toBe("authorization_code")
    expect(token.body.get("redirect_uri")).toBe(`${server.origin}/auth/custom`)
    const verifier = token.body.get("code_verifier")!
    const digest = new Bun.CryptoHasher("sha256").update(verifier).digest("base64url")
    expect(digest).toBe(location.searchParams.get("code_challenge")!)
    expect(flowLine(callback)).toBe(
      "__Host-hamur-oauth-6007951cfc0ff206=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/; HttpOnly; Secure; SameSite=Lax",
    )
    const session = cookiePair(callback, "__Host-hamur-auth")!
    expect(await (await call("/_hamur/auth/session", { headers: { cookie: session } })).json()).toEqual({
      user: { login: "ada" },
    })
  })

  test("onSuccess returning undefined answers a 302 to auth.redirect.home with the session cookie", async () => {
    const { state, cookie } = await start("/auth/github")
    const callback = await call(`/auth/github?code=good&state=${state}`, { headers: { cookie } })
    expect([callback.status, callback.headers.get("location"), await callback.text()]).toEqual([302, "/welcome", ""])
    expect(cookiePair(callback, "__Host-hamur-auth")).toBeDefined()
  })

  test("an empty scope leaves the scope parameter out", async () => {
    const { location } = await start("/auth/github")
    expect(location.searchParams.has("scope")).toBe(false)
  })

  test("a token answer that stalls after its headers answers 502 OAuth provider did not answer", async () => {
    const { state, cookie } = await start("/auth/custom")
    expect(await message(await call(`/auth/custom?code=stall&state=${state}`, { headers: { cookie } }))).toEqual([
      502,
      "OAuth provider did not answer",
    ])
  }, 20_000)

  test("error_description reaches onError without control characters and cut to 256 characters", async () => {
    const { state, cookie } = await start("/auth/onerror")
    const description = `a\u0000b\nc\u007f${"x".repeat(300)}`
    const response = await call(
      `/auth/onerror?error=access_denied&error_description=${encodeURIComponent(description)}&state=${state}`,
      { headers: { cookie } },
    )
    expect(await response.json()).toEqual({ error: "access_denied", description: `abc${"x".repeat(253)}` })
  })

  test("a replayed callback, its cookie cleared after use, answers 400 Invalid OAuth state", async () => {
    const { state, cookie } = await start("/auth/custom")
    const first = await call(`/auth/custom?code=good&state=${state}`, { headers: { cookie } })
    expect(first.status).toBe(302)
    expect(await message(await call(`/auth/custom?code=good&state=${state}`))).toEqual([400, "Invalid OAuth state"])
  })

  test("a wrong state, or no state, answers 400 and the cookie is deleted on that answer too", async () => {
    const { cookie } = await start("/auth/custom")
    const wrong = await call(`/auth/custom?code=good&state=forged`, { headers: { cookie } })
    expect(flowLine(wrong)).toBe(
      "__Host-hamur-oauth-6007951cfc0ff206=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/; HttpOnly; Secure; SameSite=Lax",
    )
    expect(await message(wrong)).toEqual([400, "Invalid OAuth state"])
    expect(await message(await call(`/auth/custom?code=good`, { headers: { cookie } }))).toEqual([
      400,
      "Invalid OAuth state",
    ])
  })

  test("starts on /auth/github and /auth/google set two cookies, and both callbacks finish in either order", async () => {
    for (const order of [
      ["/auth/github", "/auth/google"],
      ["/auth/google", "/auth/github"],
    ]) {
      const flows: Record<string, Awaited<ReturnType<typeof start>>> = {
        "/auth/github": await start("/auth/github"),
        "/auth/google": await start("/auth/google"),
      }
      expect(Object.values(flows).map((flow) => flow.cookie.split("=")[0])).toEqual([
        "__Host-hamur-oauth-08cd8795e41c13e4",
        "__Host-hamur-oauth-7319dbfc0c2ce57b",
      ])
      const jar = Object.values(flows)
        .map((flow) => flow.cookie)
        .join("; ")
      for (const path of order) {
        const callback = await call(`${path}?code=good&state=${flows[path]!.state}`, { headers: { cookie: jar } })
        expect([callback.status, callback.headers.get("location")], `${order.join(" then ")}: ${path}`).toEqual([
          302,
          "/welcome",
        ])
      }
    }
  })

  test("a seal from /auth/github, sent as is or under /auth/github-enterprise's cookie name, is refused there", async () => {
    const { state, cookie } = await start("/auth/github")
    const enterprise = `__Host-hamur-oauth-${new Bun.CryptoHasher("sha256").update("/auth/github-enterprise").digest("hex").slice(0, 16)}`
    for (const sent of [cookie, `${enterprise}=${sealOf(cookie)}`]) {
      expect(
        await message(await call(`/auth/github-enterprise?code=good&state=${state}`, { headers: { cookie: sent } })),
        sent,
      ).toEqual([400, "Invalid OAuth state"])
    }
  })

  test("a provider error=access_denied answers 401 with the code only, cut to its characters", async () => {
    const first = await start("/auth/custom")
    expect(
      await message(
        await call(`/auth/custom?error=access_denied&error_description=secret%20detail&state=${first.state}`, {
          headers: { cookie: first.cookie },
        }),
      ),
    ).toEqual([401, "OAuth error: access_denied"])
    const second = await start("/auth/custom")
    expect(
      await message(
        await call(`/auth/custom?error=${encodeURIComponent("bad <b>x</b>")}&state=${second.state}`, {
          headers: { cookie: second.cookie },
        }),
      ),
    ).toEqual([401, "OAuth error: badbxb"])
  })

  test("with issuer, a wrong or missing iss answers 400, also on an error callback", async () => {
    for (const query of [
      "code=good&iss=https%3A%2F%2Fevil.test",
      "code=good",
      "error=access_denied&iss=https%3A%2F%2Fevil.test",
      "error=access_denied",
    ]) {
      const { state, cookie } = await start("/auth/iss")
      expect(await message(await call(`/auth/iss?${query}&state=${state}`, { headers: { cookie } })), query).toEqual([
        400,
        "OAuth issuer mismatch",
      ])
    }
    const right = await start("/auth/iss")
    expect(
      await message(
        await call(`/auth/iss?error=access_denied&iss=https%3A%2F%2Fissuer.test&state=${right.state}`, {
          headers: { cookie: right.cookie },
        }),
      ),
    ).toEqual([401, "OAuth error: access_denied"])
    const ok = await start("/auth/iss")
    expect(
      (
        await call(`/auth/iss?code=good&iss=https%3A%2F%2Fissuer.test&state=${ok.state}`, {
          headers: { cookie: ok.cookie },
        })
      ).status,
    ).toBe(302)
  })

  test("client_secret_basic form-encodes the id and the secret, so :+% reach the stub's Basic header intact", async () => {
    const { state, cookie } = await start("/auth/basic")
    const before = seen.length
    const callback = await call(`/auth/basic?code=good&state=${state}`, { headers: { cookie } })
    expect([callback.status, await callback.text()]).toEqual([200, "ada tok-1"])
    const token = seen.slice(before).find((entry) => entry.path === "/token")!
    const decoded = atob(token.authorization!.replace(/^Basic /, ""))
    const index = decoded.indexOf(":")
    const form = (text: string) => decodeURIComponent(text.replace(/\+/g, " "))
    expect([form(decoded.slice(0, index)), form(decoded.slice(index + 1))]).toEqual([CLIENT_ID, CLIENT_SECRET])
    expect(token.body.has("client_secret")).toBe(false)
  })

  test("a token endpoint that refuses the code answers 401 OAuth token request failed", async () => {
    const { state, cookie } = await start("/auth/custom")
    expect(await message(await call(`/auth/custom?code=bad&state=${state}`, { headers: { cookie } }))).toEqual([
      401,
      "OAuth token request failed",
    ])
  })

  test("tokenAuth none without PKCE, and a confidential client without a secret, throw when the handler is defined", async () => {
    expect(await (await call("/misuse")).json()).toEqual([
      'HAMUR_E5111: oauthHandler tokenAuth "none" needs pkce',
      'HAMUR_E5111: oauthHandler tokenAuth "client_secret_basic" needs clientSecret',
      "defined",
    ])
  })

  test("a form_post start without an originCheck route rule throws the originCheck message", async () => {
    const response = await call("/auth/sso")
    expect(response.status).toBe(500)
    expect(response.headers.get("location")).toBeNull()
    const expected = diagnostic(
      {
        code: "HAMUR_E5114",
        message:
          '@hamur/auth: oauthHandler with responseMode "form_post" needs routeRules["/auth/sso"].originCheck.allow to list the provider\'s origin',
      },
      {},
    )
    const logged = () =>
      server
        .output()
        .split("\n")
        .flatMap((line) => {
          try {
            return [JSON.parse(line) as { err?: { message?: unknown } }]
          } catch {
            return []
          }
        })
        .map((entry) => entry.err?.message)
    const deadline = performance.now() + 2_000
    while (!logged().includes(expected) && performance.now() < deadline) await Bun.sleep(25)
    expect(logged()).toContain(expected)
  })

  test("a form_post start does not throw when the origin check would let the provider post: a cors rule, or the provider in server.originCheck.allow", async () => {
    for (const path of ["/cors/sso", "/global/sso"]) {
      const response = await call(path)
      expect([response.status, flowLine(response) !== undefined], path).toEqual([302, true])
    }
  })

  test("a form_post start passes under a less specific rule (/sso/**), and its cross-site callback passes the origin check only from the listed origin", async () => {
    const { response, location, state, cookie } = await start("/sso/post")
    expect(response.status).toBe(302)
    expect(location.searchParams.get("response_mode")).toBe("form_post")
    expect(flowLine(response)).toEndWith("; Path=/; HttpOnly; Secure; SameSite=None")
    const post = (origin: string) =>
      call("/sso/post", {
        method: "POST",
        headers: {
          cookie,
          origin,
          "sec-fetch-site": "cross-site",
          "content-type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({ code: "good", state }).toString(),
      })
    expect(await message(await post("https://evil.test"))).toEqual([403, "Cross-origin request blocked"])
    const callback = await post("https://idp.test")
    expect([callback.status, callback.headers.get("location")]).toEqual([302, "/welcome"])
  })
})

describe("the flow cookie under hamur dev on plain http", () => {
  const seen: Seen[] = []
  let stub: ReturnType<typeof Bun.serve> | undefined
  let app: FakeApp | undefined
  let dev: ReturnType<typeof Bun.spawn> | undefined
  let origin = ""

  beforeAll(async () => {
    stub = startStub(seen)
    const all = files(stub.url.origin)
    app = await createApp(
      {
        "app/pages/index.ts": all["app/pages/index.ts"]!,
        "server/index.ts": `import { defineServer } from "hamur/server";\nexport { github } from "./oauth.ts";\nexport default defineServer({});\n`,
        "server/oauth.ts": all["server/oauth.ts"]!,
      },
      `import auth from "@hamur/auth";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [auth({ redirect: { home: "/welcome" } })] }));`,
    )
    await linkPackages(app.root)
    const child = Bun.spawn(
      [process.execPath, join(import.meta.dir, "../../../../hamur/bin/hamur.ts"), "dev", app.root, "--port", "0"],
      {
        cwd: app.root,
        env: { ...process.env, HAMUR_KEY: KEY },
        stdin: "ignore",
        stdout: "pipe",
        stderr: "pipe",
      },
    )
    dev = child
    let log = ""

    for (const stream of [child.stdout, child.stderr]) {
      void (async () => {
        const decoder = new TextDecoder()
        for await (const chunk of stream) log += decoder.decode(chunk)
      })()
    }
    const deadline = Date.now() + 60_000
    while (!origin && Date.now() < deadline) {
      origin = log.match(/Local: (\S+?)\/?\n/)?.[1] ?? ""
      if (!origin) await Bun.sleep(50)
    }
    if (!origin) throw new Error(`hamur dev did not start:\n${log}`)
  }, TIMEOUT)
  afterAll(async () => {
    dev?.kill()
    await dev?.exited
    await app?.cleanup()
    await stub?.stop(true)
  })

  test("the start sets hamur-oauth-<h> on Path=/ without Secure, and its callback finishes and deletes it", async () => {
    expect(new URL(origin).protocol).toBe("http:")
    const response = await fetch(`${origin}/auth/github`, { redirect: "manual" })
    const line = response.headers.getSetCookie().find((entry) => entry.includes("hamur-oauth"))!
    expect(line).toMatch(/^hamur-oauth-08cd8795e41c13e4=[^;]+; Max-Age=600; Path=\/; HttpOnly; SameSite=Lax$/)
    const state = new URL(response.headers.get("location")!).searchParams.get("state")!
    const callback = await fetch(`${origin}/auth/github?code=good&state=${state}`, {
      redirect: "manual",
      headers: { cookie: line.split(";")[0]! },
    })
    expect([callback.status, callback.headers.get("location")]).toEqual([302, "/welcome"])
    expect(callback.headers.getSetCookie().find((entry) => entry.includes("hamur-oauth"))).toBe(
      "hamur-oauth-08cd8795e41c13e4=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/; HttpOnly; SameSite=Lax",
    )
    expect(seen.map((entry) => entry.path)).toEqual(["/token"])
  }, 30_000)
})
