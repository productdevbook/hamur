import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test"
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
import { authenticate, createAuthenticator, register } from "../../../test/webauthn.ts"
import { diagnostic } from "hamur/kit"
import { env } from "hamur"
import { cloudflareKV, redis } from "hamur/storage"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../../../hamur/src/config/use.ts"))

const TIMEOUT = 120_000
const KEY = Buffer.from(new Uint8Array(32).fill(5)).toString("base64url")
const COOKIE = "__Host-hamur-webauthn-5b4e7758ae274a7b"
const RP = { rpID: "app.test", origin: "https://app.test" }

const SESSION_ENV = `import { defineEnv } from "hamur";\nexport default defineEnv({ SESSION_KEY: { default: "" } });\n`

const FILES: Record<string, string> = {
  "app/pages/index.ts": `export default () => "home";`,
  "server/index.ts": `import { defineServer } from "hamur/server";\nexport { passkey, signIn } from "./passkey.ts";\nexport default defineServer({});\n`,
  "server/passkey.ts": `import { webAuthnAuthenticate, webAuthnRegister } from "@hamur/auth/server";
import { defineHandler } from "hamur/server";
const credentials = new Map();
export const passkey = defineHandler({ route: "/auth/passkey", method: "POST", raw: true, handler: webAuthnRegister({ onSuccess: (event, { credential }) => { credentials.set(credential.id, credential); return { id: credential.id, userHandle: credential.userHandle }; } }) });
export const signIn = defineHandler({ route: "/auth/sign-in", method: "POST", raw: true, handler: webAuthnAuthenticate({ getCredential: async (event, id) => credentials.get(id), onSuccess: (event, { credential, counter }) => ({ id: credential.id, counter }) }) });
`,
}

const apps: FakeApp[] = []
afterEach(async () => {
  for (const app of apps.splice(0)) await app.cleanup()
})

async function builtApp(config: string, options = ""): Promise<FakeApp> {
  const app = await createApp(
    { ...FILES, "app/env.ts": SESSION_ENV },
    `import auth from "@hamur/auth";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [auth(${options})], ${config} }));`,
  )
  await linkPackages(app.root)
  await build(await createContext({ rootDir: app.root }))
  return app
}

async function buildError(config: string, options = ""): Promise<string> {
  const app = await createApp(
    { ...FILES, "app/env.ts": SESSION_ENV },
    `import auth from "@hamur/auth";

import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [auth(${options})], ${config} }));`,
  )
  apps.push(app)
  await linkPackages(app.root)
  return createContext({ rootDir: app.root })
    .then(build)
    .then(
      () => "",
      (error: Error) => error.message,
    )
}

const jsonLines = (text: string) =>
  text
    .split("\n")
    .filter((line) => line.startsWith("{"))
    .map((line) => JSON.parse(line) as { level: string; msg: string })

describe("the passkey handlers in a built bun server", () => {
  let app: FakeApp
  let server: ServedOutput
  beforeAll(async () => {
    app = await builtApp(`preset: "bun"`, `{ webauthn: { rpID: "app.test" } }`)
    server = await serveOutput(app.root, "bun", { HAMUR_KEY: KEY })
  }, TIMEOUT)
  afterAll(async () => {
    await server?.stop()
    await app?.cleanup()
  })

  const post = (path: string, body: unknown, cookie?: string) =>
    fetch(`${server.origin}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
      body: JSON.stringify(body),
    })
  const start = async (path: string, body: Record<string, unknown> = {}) => {
    const response = await post(path, { step: "options", ...body })
    const line = response.headers
      .getSetCookie()
      .find((entry) => entry.startsWith(`${COOKIE}=`) || entry.startsWith("__Host-hamur-webauthn-"))!
    return {
      response,
      line,
      cookie: line.split(";")[0]!,
      options: (await response.json()) as { challenge: string; user?: { id: string } },
    }
  }
  const answer = async (response: Response) => [
    response.status,
    ((await response.json()) as { message?: string }).message,
  ]

  test("the start logs the one-process warning of the fs session mount once, as a JSON line", () => {
    const warnings = jsonLines(server.output()).filter(
      (line) => line.level === "warn" && line.msg.startsWith("HAMUR_W5106 @hamur/auth: single-use"),
    )
    expect(warnings.map((line) => line.msg)).toEqual([
      diagnostic(
        {
          code: "HAMUR_W5106",
          message:
            '@hamur/auth: single-use tokens and challenges count on the "session" mount (fs) in this process only; run one process, or mount storage.session on redis, db or sqlite',
        },
        {},
      ),
    ])
  })

  test("the options step on /auth/passkey answers set-cookie __Host-hamur-webauthn-5b4e7758ae274a7b=<seal>; Max-Age=300; Path=/; HttpOnly; Secure; SameSite=Strict", async () => {
    const { response, line } = await start("/auth/passkey", { user: { userName: "ada" } })
    expect(response.status).toBe(200)
    expect(response.headers.getSetCookie().filter((entry) => entry.includes("hamur-webauthn"))).toHaveLength(1)
    expect(line).toMatch(
      /^__Host-hamur-webauthn-5b4e7758ae274a7b=[^;]+; Max-Age=300; Path=\/; HttpOnly; Secure; SameSite=Strict$/,
    )
  })

  test("a verify carrying that seal only as hamur-webauthn-5b4e7758ae274a7b or hamur-webauthn fails challenge", async () => {
    const authenticator = await createAuthenticator(-7)
    for (const name of ["hamur-webauthn-5b4e7758ae274a7b", "hamur-webauthn"]) {
      const { cookie, options } = await start("/auth/passkey", { user: { userName: "ada" } })
      const seal = cookie.slice(cookie.indexOf("=") + 1)
      const response = await register(authenticator, { ...RP, challenge: options.challenge })
      expect(await answer(await post("/auth/passkey", { step: "verify", response }, `${name}=${seal}`))).toEqual([
        400,
        "WebAuthn verification failed: challenge",
      ])
    }
  })

  test("register then sign in, with a replayed verify refused", async () => {
    const authenticator = await createAuthenticator(-7, { counter: 1 })
    const registration = await start("/auth/passkey", { user: { userName: "ada" } })
    const response = await register(authenticator, { ...RP, challenge: registration.options.challenge })
    const registered = await post("/auth/passkey", { step: "verify", response }, registration.cookie)
    expect(await registered.json()).toEqual({ id: response.id, userHandle: registration.options.user!.id })
    expect(await answer(await post("/auth/passkey", { step: "verify", response }, registration.cookie))).toEqual([
      400,
      "WebAuthn verification failed: challenge",
    ])

    const login = await start("/auth/sign-in")
    authenticator.counter = 2
    const assertion = await authenticate(authenticator, {
      ...RP,
      challenge: login.options.challenge,
      userHandle: registration.options.user!.id,
    })
    expect(await (await post("/auth/sign-in", { step: "verify", response: assertion }, login.cookie)).json()).toEqual({
      id: response.id,
      counter: 2,
    })
  })
})

test(
  "a built server without auth.webauthn.rpID or server.allowedHosts does not start",
  async () => {
    const app = await builtApp(`preset: "bun"`)
    apps.push(app)
    const child = Bun.spawn(["bun", join(app.root, ".output/server/index.mjs")], {
      cwd: app.root,
      env: { ...process.env, PORT: "0", HOST: "127.0.0.1", HAMUR_KEY: KEY },
      stdout: "pipe",
      stderr: "pipe",
    })
    const code = await child.exited
    const output = (await new Response(child.stdout).text()) + (await new Response(child.stderr).text())
    expect(code).not.toBe(0)
    expect(output).toContain(
      diagnostic(
        {
          code: "HAMUR_E5120",
          message: "@hamur/auth: webauthn needs auth.webauthn.rpID or server.allowedHosts in production",
        },
        {},
      ),
    )
  },
  TIMEOUT,
)

test(
  "the session mount must give an atomic increment: a cloudflare build with the KV mount, an encrypted mount and no mount fail",
  async () => {
    expect(
      await buildError(
        `preset: "cloudflare", storage: ${JSON.stringify({ session: cloudflareKV({ binding: "SESSION" }) })}`,
        `{ webauthn: { rpID: "app.test" } }`,
      ),
    ).toBe(
      diagnostic(
        {
          code: "HAMUR_E5103",
          message:
            '@hamur/auth: webAuthnRegister needs an atomic increment for single-use challenges; the "session" mount uses cloudflare-kv on the cloudflare preset; set storage.session to dbStorage({{}}) of @hamur/db/storage, or to redis, planetscale or sqlite of hamur/storage',
        },
        {},
      ),
    )
    expect(
      await buildError(
        `preset: "bun", storage: ${JSON.stringify({ session: redis({ url: "redis://127.0.0.1:6379", encrypt: env("SESSION_KEY") }) })}`,
      ),
    ).toBe(
      diagnostic(
        {
          code: "HAMUR_E5103",
          message:
            '@hamur/auth: webAuthnRegister needs an atomic increment for single-use challenges; the "session" mount has encrypt, whose increment is not atomic; set storage.session to dbStorage({{}}) of @hamur/db/storage, or to redis, planetscale or sqlite of hamur/storage',
        },
        {},
      ),
    )
    expect(await buildError(`preset: "vercel"`)).toBe(
      diagnostic(
        {
          code: "HAMUR_E5122",
          message:
            "@hamur/auth: webAuthnRegister needs the session storage mount for single-use challenges; set storage.session",
        },
        {},
      ),
    )
  },
  TIMEOUT,
)
