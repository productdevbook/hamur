import { join } from "node:path"
import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { diagnostic } from "hamur/kit"
import { build } from "../../../../../hamur/src/build/build.ts"
import { createContext, type HamurContext } from "../../../../../hamur/src/build/context.ts"
import {
  createApp,
  linkPackages,
  serveOutput,
  type ServedOutput,
  type FakeApp,
} from "../../../../../../tests/utils/app.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../../../../hamur/src/config/use.ts"))

const TIMEOUT = 120_000
const KEY = Buffer.from(new Uint8Array(32).fill(5)).toString("base64url")

describe("presets in a built server", () => {
  let app: FakeApp
  let server: ServedOutput
  let bare: ServedOutput | undefined
  let hamur: HamurContext
  const call = (path: string, init: RequestInit = {}) =>
    fetch(`${server.origin}${path}`, { redirect: "manual", ...init })
  const message = async (response: Response) => [
    response.status,
    ((await response.json()) as { message: string }).message,
  ]
  const logged = (from: ServedOutput = server) =>
    from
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

  beforeAll(async () => {
    app = await createApp(
      {
        "app/pages/index.ts": `export default () => "home";`,
        "app/env.ts": `import { defineEnv } from "hamur";
export default defineEnv({ GITHUB_CLIENT_ID: { default: "" }, X_CLIENT_ID: { default: "" }, DISCORD_CLIENT_ID: { default: "" } });
`,
        "server/index.ts": `import { defineServer } from "hamur/server";\nexport { github, google, apple, discord, x, other, provider } from "./oauth.ts";\nexport default defineServer({});\n`,
        "server/oauth.ts": `import { oauthApple, oauthDiscord, oauthGitHub, oauthGoogle, oauthX } from "@hamur/auth/server";
import { defineHandler } from "hamur/server";
const onSuccess = () => new Response("signed in");
export const github = defineHandler({ route: "/auth/github", method: "GET", raw: true, handler: oauthGitHub({ onSuccess }) });
export const google = defineHandler({ route: "/auth/google", method: "GET", raw: true, handler: oauthGoogle({ onSuccess }) });
export const apple = defineHandler({ route: "/auth/apple", method: "*", raw: true, handler: oauthApple({ onSuccess }) });
export const discord = defineHandler({ route: "/auth/discord", method: "GET", raw: true, handler: oauthDiscord({ onSuccess }) });
export const provider = defineHandler({ route: "/auth/:provider", method: "*", raw: true, handler: oauthApple({ onSuccess }) });
export const x = defineHandler({ route: "/auth/x", method: "GET", raw: true, handler: oauthX({ onSuccess }) });
export const other = defineHandler({ route: "/other", method: "POST", raw: true, handler: () => new Response("posted") });
`,
      },
      `import { env } from "hamur";
import auth from "@hamur/auth";

import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", use: [auth({ oauth: { github: { clientId: env("GITHUB_CLIENT_ID"), clientSecret: "s" }, x: { clientId: env("X_CLIENT_ID"), clientSecret: "s" }, discord: { clientId: env("DISCORD_CLIENT_ID") }, apple: { clientId: "com.example.web", teamId: "T", keyId: "K" } } })] }));`,
    )
    await linkPackages(app.root)
    hamur = await createContext({ rootDir: app.root })
    await build(hamur)
    server = await serveOutput(app.root, "bun", {
      HAMUR_KEY: KEY,
      GITHUB_CLIENT_ID: "id-from-env",
      X_CLIENT_ID: "x-id-from-env",
      DISCORD_CLIENT_ID: "1234567890123456789",
    })
  }, TIMEOUT)
  afterAll(async () => {
    await bare?.stop()
    await server?.stop()
    await app?.cleanup()
  })

  test('auth.oauth.github.clientId as env("GITHUB_CLIENT_ID") is read at server start', async () => {
    const response = await call("/auth/github")
    expect(response.status).toBe(302)
    const location = new URL(response.headers.get("location")!)
    expect([location.host, location.searchParams.get("client_id")]).toEqual(["github.com", "id-from-env"])
  })

  test('a 19-digit client id from env("DISCORD_CLIENT_ID") reaches the authorize URL as its text, not a rounded number', async () => {
    const response = await call("/auth/discord")
    expect(response.status).toBe(302)
    expect(new URL(response.headers.get("location")!).searchParams.get("client_id")).toBe("1234567890123456789")
  })

  test(
    'env("X_CLIENT_ID") is x\'s client id',
    async () => {
      const response = await call("/auth/x")
      expect(response.status).toBe(302)
      expect(new URL(response.headers.get("location")!).searchParams.get("client_id")).toBe("x-id-from-env")
    },
    TIMEOUT,
  )

  test(
    "with X_CLIENT_ID unset, x's start answers 500 and logs the variable",
    async () => {
      bare = await serveOutput(app.root, "bun", { HAMUR_KEY: KEY })
      const unset = await fetch(`${bare.origin}/auth/x`, { redirect: "manual" })
      expect(unset.status).toBe(500)
      const deadline = performance.now() + 2_000
      const expected = diagnostic(
        "HAMUR_E2222",
        '@hamur/auth: oauthX auth.oauth.x.clientId reads env "X_CLIENT_ID", which is not set',
      )
      while (!logged(bare).includes(expected) && performance.now() < deadline) await Bun.sleep(25)
      expect(logged(bare)).toContain(expected)
    },
    TIMEOUT,
  )

  const waitForLog = async (expected: string) => {
    const deadline = performance.now() + 2_000
    while (!logged().includes(expected) && performance.now() < deadline) await Bun.sleep(25)
    expect(logged()).toContain(expected)
  }

  test("without an oauthAtproto route the module serves no AT Protocol client metadata", async () => {
    expect((await call("/_hamur/auth/atproto/client-metadata.json")).status).toBe(404)
    expect(hamur.serverRoutes.some(({ path }) => path.startsWith("/_hamur/auth/atproto"))).toBe(false)
  })

  test("a preset with no client id answers 500 and logs the missing client id message", async () => {
    const response = await call("/auth/google")
    expect(response.status).toBe(500)
    await waitForLog(
      diagnostic({ code: "HAMUR_E5111", message: "@hamur/auth: oauthGoogle needs auth.oauth.google.clientId" }, {}),
    )
  })

  test("with no routeRules in the config, apple's form-post callback passes the origin check on its route; a cross-site form post from Apple to another route is refused", async () => {
    const started = await call("/auth/apple")
    expect(started.status).toBe(302)
    expect(new URL(started.headers.get("location")!).searchParams.get("response_mode")).toBe("form_post")
    const post = (path: string) =>
      call(path, {
        method: "POST",
        headers: {
          origin: "https://appleid.apple.com",
          "sec-fetch-site": "cross-site",
          "content-type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({ code: "c", state: "not-the-state" }).toString(),
      })
    expect(await message(await post("/auth/apple"))).toEqual([400, "Invalid OAuth state"])
    expect(await message(await post("/auth/github"))).toEqual([403, "Cross-origin request blocked"])
    expect(hamur.options.server.originCheck).toEqual({ allow: [] })
    expect(hamur.options.routeRules).toEqual({})
    expect(hamur.routeRules).toEqual({
      "/auth/apple": { originCheck: { allow: ["https://appleid.apple.com"] } },
      "/_version.json": { headers: { "cache-control": "no-cache" } },
    })
    expect(await message(await post("/other"))).toEqual([403, "Cross-origin request blocked"])
  })

  test("an oauthApple route with a parameter gets no rule; its start answers 500 and logs the originCheck message", async () => {
    const response = await call("/auth/sso")
    expect(response.status).toBe(500)
    await waitForLog(
      diagnostic(
        {
          code: "HAMUR_E5114",
          message: `@hamur/auth: oauthHandler with responseMode "form_post" needs routeRules["/auth/sso"].originCheck.allow to list the provider's origin`,
        },
        {},
      ),
    )
  })
})
