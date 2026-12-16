import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "bun:test"
import { mkdir, rename } from "node:fs/promises"
import { join } from "node:path"
import { build } from "../../../hamur/src/build/build.ts"
import { createContext } from "../../../hamur/src/build/context.ts"
import { clearSentMail, sentMail, type MailRecord } from "../../../mail/src/test.ts"
import { createApp, linkPackages, serveOutput, type FakeApp, type ServedOutput } from "../../../../tests/utils/app.ts"
import { diagnostic } from "hamur/kit"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../../hamur/src/config/use.ts"))

const TIMEOUT = 120_000
const KEY = Buffer.from(new Uint8Array(32).fill(9)).toString("base64url")
const SAMPLES = new URL("../../../../apps/web/samples/auth/", import.meta.url)
const PURPOSES = ["magic-link", "verify-email", "password-reset"] as const
const PAGES = {
  "magic-link": ["/auth/magic-link", "Sign in to Acme"],
  "verify-email": ["/auth/verify-email", "Confirm your email"],
  "password-reset": ["/auth/reset-password", "Reset your password"],
} as const

const LINKS = `import { consumeAuthToken, sendAuthLink } from "@hamur/auth/server";
import { defineHandler } from "hamur/server";
export const sendLink = defineHandler({
  route: "/link/send",
  method: "POST",
  raw: true,
  handler: async (_, { event }) => {
    await sendAuthLink(event, await event.request.json());
    return { sent: true };
  },
});
export const openLink = defineHandler({
  route: "/link/open",
  method: "POST",
  raw: true,
  handler: async (_, { event }) => {
    const { token, purpose } = await event.request.json();
    return consumeAuthToken(event, token, purpose);
  },
});
`

const USERS = `import { defineHandler } from "hamur/server";
import { saveUser } from "./users.ts";
export const setUser = defineHandler({
  route: "/user",
  method: "POST",
  raw: true,
  handler: async (_, { event }) => {
    await saveUser(await event.request.json());
    return { saved: true };
  },
});
`

async function appOf(modules: string, files: Record<string, string>): Promise<FakeApp> {
  const app = await createApp(
    { "app/pages/index.ts": `export default () => "home";`, ...files },
    `import auth from "@hamur/auth";
import mail from "@hamur/mail";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", use: [${modules
      .split(", ")
      .map((name) => (name === "mail" ? `mail({ from: "hello@acme.dev" })` : `${name}()`))
      .join(", ")}], app: { baseURL: "/base/" }, site: { url: "https://acme.dev", name: "Acme" } }));`,
  )
  await linkPackages(app.root)
  return app
}

describe("sendAuthLink in a built app", () => {
  let app: FakeApp
  let server: ServedOutput
  let outbox: { dir: string }

  beforeAll(async () => {
    const sample = (name: string) => Bun.file(new URL(name, SAMPLES)).text()
    app = await appOf("auth, mail", {
      "server/index.ts": `export { openLink, sendLink } from "./links.ts";\nexport { setUser } from "./seed.ts";\nexport { requestReset, resetPassword } from "./password-reset.ts";\n`,
      "server/links.ts": LINKS,
      "server/seed.ts": USERS,
      "server/users.ts": await sample("users.ts"),
      "server/attempts.ts": await sample("attempts.ts"),
      "server/password-reset.ts": await sample("password-reset.ts"),
    })
    outbox = { dir: join(app.root, ".hamur/mail") }
    await build(await createContext({ rootDir: app.root }))
    server = await serveOutput(app.root, "bun", { HAMUR_KEY: KEY })
  }, TIMEOUT)
  afterAll(async () => {
    await server?.stop()
    await app?.cleanup()
  })
  beforeEach(() => clearSentMail(outbox))

  const post = (path: string, body: unknown) =>
    fetch(`${server.origin}/base${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    })

  const linkOf = (mail: MailRecord): URL => new URL(/<a href="([^"]+)"/.exec(mail.html)![1]!)

  async function nextMail(): Promise<MailRecord> {
    for (let left = 200; left > 0; left--) {
      const [mail] = await sentMail(outbox).catch(() => [])
      if (mail) return mail
      await Bun.sleep(25)
    }
    throw new Error(`no mail was sent\n${server.output()}`)
  }

  for (const purpose of PURPOSES) {
    test(`${purpose} mails a link whose token opens once, for that purpose only`, async () => {
      const options = { purpose, email: "ada@example.com", data: { userId: "u1" }, next: "/account" }
      expect((await post("/link/send", options)).status).toBe(200)
      const mail = await nextMail()
      const url = linkOf(mail)
      const [page, subject] = PAGES[purpose]
      expect([mail.to, mail.subject]).toEqual([["ada@example.com"], subject])
      expect(url.origin + url.pathname).toBe(`https://acme.dev/base${page}`)
      const token = url.searchParams.get("token")!
      for (const other of PURPOSES.filter((name) => name !== purpose))
        expect((await post("/link/open", { token, purpose: other })).status).toBe(400)
      const opened = await post("/link/open", { token, purpose })
      expect([opened.status, await opened.json()]).toEqual([
        200,
        { email: "ada@example.com", data: { userId: "u1" }, next: "/account" },
      ])
      expect((await post("/link/open", { token, purpose })).status).toBe(400)
      expect(server.output()).not.toContain(token)
    })
  }

  test("a next of https://evil.example and a list of addresses throw, and nothing is sent", async () => {
    const options = { purpose: "magic-link", email: "ada@example.com" }
    expect((await post("/link/send", { ...options, next: "https://evil.example" })).status).toBe(500)
    expect((await post("/link/send", { ...options, email: ["ada@example.com", "eve@evil.example"] })).status).toBe(500)
    expect(await sentMail(outbox)).toEqual([])
  })

  test("the password-reset recipe sets a password once, and refuses a link after the password changed", async () => {
    const user = { id: "u1", email: "ada@example.com", name: "Ada", role: "member", handle: "h" }
    const reset = (token: string) => post("/auth/reset", { token, password: "correct horse battery" })
    const request = async (email = user.email) => {
      await clearSentMail(outbox)
      expect((await post("/auth/reset/send", { email })).status).toBe(200)
      const mail = await nextMail()
      expect(mail.to).toEqual([user.email])
      return linkOf(mail).searchParams.get("token")!
    }
    await post("/user", { ...user, passwordHash: "hash-before-the-change" })
    const used = await request(" ADA@example.com ")
    expect((await reset(used)).status).toBe(200)
    expect((await reset(used)).status).toBe(400)
    const stale = await request()
    await post("/user", { ...user, passwordHash: "hash-changed-by-another-path" })
    expect((await reset(stale)).status).toBe(400)
    const links = [await request(), await request()]
    const together = await Promise.all(links.map(reset))
    expect(together.map((response) => response.status).sort()).toEqual([200, 400])
  })

  test("the recipe's rate limit counts one address however it is padded", async () => {
    const statuses: number[] = []
    // 5 a minute: eleven requests pass the limit even when they span two windows
    for (let pad = 0; pad < 11; pad++)
      statuses.push((await post("/auth/reset/send", { email: `${" ".repeat(pad)}bob@example.com` })).status)
    expect(statuses).toContain(429)
  })
})

describe("without mail() in use", () => {
  const apps: FakeApp[] = []
  afterEach(async () => {
    for (const app of apps.splice(0)) await app.cleanup()
  })

  test(
    "a layer's own @hamur/mail is found, though the app's root does not resolve it",
    async () => {
      const app = await createApp(
        {
          "app/pages/index.ts": `export default () => "home";`,
          "layers/base/hamur.config.ts": `import { defineConfig } from "hamur";\nimport mail from "@hamur/mail";\nexport default defineConfig(() => ({ use: [mail({ from: "hello@acme.dev" })] }));`,
        },
        `import auth from "@hamur/auth";
import base from "./layers/base/hamur.config.ts";

import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", use: [base(), auth()], site: { url: "https://acme.dev" } }));`,
      )
      apps.push(app)
      await linkPackages(app.root)
      const own = join(app.root, "layers/base/node_modules/@hamur")
      await mkdir(own, { recursive: true })
      await rename(join(app.root, "node_modules/@hamur/mail"), join(own, "mail"))
      const hamur = await createContext({ rootDir: app.root })
      expect(await hamur.vfs.source("#hamur/auth/email", "server")).toMatch(
        /loadMail = \(\) => import\(".*mail\/src\/server\/index\.ts"\)/,
      )
    },
    TIMEOUT,
  )

  test(
    "a server file that imports sendAuthLink fails the build",
    async () => {
      const app = await appOf("auth", {
        "server/index.ts": `export { openLink, sendLink } from "./links.ts";\n`,
        "server/links.ts": LINKS,
      })
      apps.push(app)
      const message = await createContext({ rootDir: app.root })
        .then(build)
        .then(
          () => "",
          (error: Error) => error.message,
        )
      expect(message).toBe(
        diagnostic({ code: "HAMUR_E5107", message: "@hamur/auth: sendAuthLink needs mail() in use" }, {}),
      )
    },
    TIMEOUT,
  )
})
