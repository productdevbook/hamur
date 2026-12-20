import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { diagnostic } from "hamur/kit"
import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { defineHandler, defineMiddleware } from "hamur/server"
import { build } from "../../hamur/src/build/build.ts"
import { createContext } from "../../hamur/src/build/context.ts"
import { createApp, linkPackages, serveOutput, type ServedOutput, type FakeApp } from "../../../tests/utils/app.ts"
import type { User } from "./index.ts"
import type { requireUser } from "./middleware.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../hamur/src/config/use.ts"))

const TIMEOUT = 120_000
const KEY = Buffer.from(new Uint8Array(32).fill(7)).toString("base64url")
const fnId = (name: string) => new Bun.CryptoHasher("sha256").update(`#server#${name}`).digest("hex").slice(0, 16)

const FILES: Record<string, string> = {
  "app/pages/index.ts": `import { whoami } from "#server";\nexport default () => typeof whoami;`,
  "server/index.ts": `import { requireUser } from "@hamur/auth/middleware";
import { defineServer } from "hamur/server";
import { keepEvent } from "./keep-event.ts";
export { login, adminData, visit } from "./routes.ts";
export { whoami } from "./whoami.ts";
export { chat } from "./chat.ts";
export default defineServer({
  middleware: [{ route: "/api/admin", handler: requireUser }, { route: "/admin/**", handler: requireUser }, { route: "/ws", handler: requireUser }, { route: "/ws", handler: keepEvent }],
});
`,
  "server/keep-event.ts": `import { setUserSession } from "@hamur/auth/server";
import { defineMiddleware } from "hamur/server";
export const keepEvent = defineMiddleware(async ({ event, next }) => {
  const wrote = await setUserSession(event, { visits: 1 }).then(() => "the step wrote", (error) => error.message);
  return next({ context: { upgrade: event, wrote } });
});
`,
  "server/routes.ts": `import { setUserSession } from "@hamur/auth/server";
import { defineHandler, defineMiddleware } from "hamur/server";
export const login = defineHandler({ route: "/login", method: "POST", raw: true, async handler(_, { event }) {
  await setUserSession(event, { user: { name: "ada" } });
  return { ok: true };
} });
export const visit = defineHandler({ route: "/api/visit", method: "POST", raw: true, async handler(_, { event }) {
  await setUserSession(event, { visits: 2 });
  return { ok: true };
} });
export const adminData = defineHandler({ route: "/api/admin", method: "GET", raw: true, handler: (_, { event }) => ({ user: event.context.user }) });
`,
  "server/whoami.ts": `import { requireUser } from "@hamur/auth/middleware";
import { defineHandler, defineMiddleware } from "hamur/server";
export const whoami = defineHandler({ method: "GET", middleware: [requireUser], handler: (_, ctx) => ctx.context.user.name });
`,
  "server/chat.ts": `import { setUserSession } from "@hamur/auth/server";
import { defineHandler, defineMiddleware } from "hamur/server";
export const chat = defineHandler({
  route: "/ws",
  websocket: {
    async open(peer) {
      peer.send("hello " + peer.context.user.name);
      peer.send(peer.context.wrote);
      await setUserSession(peer.context.upgrade, { user: { name: "eve" } }).then(() => peer.send("written"), (error) => peer.send(error.message));
    },
  },
});
`,
}

describe("requireUser and the WebSocket guard on the bun preset", () => {
  let app: FakeApp
  let server: ServedOutput
  let cookie: string
  const call = (path: string, init: RequestInit = {}) =>
    fetch(`${server.origin}${path}`, { redirect: "manual", ...init })

  beforeAll(async () => {
    app = await createApp(
      FILES,
      `import auth from "@hamur/auth";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", use: [auth()] }));`,
    )
    await linkPackages(app.root)
    await build(await createContext({ rootDir: app.root }))
    server = await serveOutput(app.root, "bun", { HAMUR_KEY: KEY })
    const login = await call("/login", { method: "POST" })
    cookie = login.headers
      .getSetCookie()
      .find((line) => line.startsWith("__Host-hamur-auth="))!
      .split(";")[0]!
  }, TIMEOUT)
  afterAll(async () => {
    await server?.stop()
    await app?.cleanup()
  })

  test("GET /api/admin under requireUser answers 401 to an anonymous request and the route sees the user with a session", async () => {
    const anonymous = await call("/api/admin")
    expect([anonymous.status, ((await anonymous.json()) as { message: string }).message]).toEqual([401, "Unauthorized"])
    const document = await call("/api/admin", { headers: { accept: "text/html" } })
    expect([document.status, document.headers.get("location")]).toEqual([302, "/login?redirect=%2Fapi%2Fadmin"])
    const post = await call("/admin/x", { method: "POST", headers: { accept: "text/html" } })
    expect(post.status).toBe(401)
    expect(await (await call("/api/admin", { headers: { cookie } })).json()).toEqual({ user: { name: "ada" } })
  })

  test("a handler with middleware: [requireUser] answers 401 to an anonymous call, even one that prefers HTML", async () => {
    for (const accept of ["application/json", "text/html"]) {
      const anonymous = await call(`/_hamur/fn/${fnId("whoami")}`, { headers: { accept } })
      expect(anonymous.status).toBe(401)
    }
    const signed = await call(`/_hamur/fn/${fnId("whoami")}`, { headers: { cookie } })
    expect(signed.status).toBe(200)
    expect(await signed.text()).toContain("ada")
  })

  test("the client build keeps no server part of requireUser", async () => {
    const dir = join(app.root, ".output/public")
    const files = (await readdir(dir, { recursive: true })).filter((file) => file.endsWith(".js"))
    const client = (await Promise.all(files.map((file) => readFile(join(dir, file), "utf8")))).join("\n")
    expect(client).toContain(fnId("whoami"))
    expect(client).not.toContain("read-only in WebSocket hooks")
    expect(client).not.toContain("hamur-auth")
  })

  test("an upgrade without a session gets 401 and no socket; with one, open sees the user and the session is read-only", async () => {
    const upgrade = {
      upgrade: "websocket",
      connection: "Upgrade",
      "sec-websocket-key": "dGhlIHNhbXBsZSBub25jZQ==",
      "sec-websocket-version": "13",
    }
    for (const accept of ["*/*", "text/html"]) {
      const refused = await call("/ws", { headers: { ...upgrade, accept } })
      expect([refused.status, refused.headers.get("location")], accept).toEqual([401, null])
    }
    const seen = await new Promise<string[]>((resolve, reject) => {
      const messages: string[] = []
      const ws = new WebSocket(`${server.origin.replace("http", "ws")}/ws`, {
        headers: { cookie },
      } as unknown as string[])
      ws.onerror = () => reject(new Error("no socket on /ws"))
      ws.onmessage = ({ data }) => {
        messages.push(String(data))
        if (messages.length === 3) {
          ws.close()
          resolve(messages)
        }
      }
    })
    expect(seen).toEqual([
      "hello ada",
      "the step wrote",
      diagnostic(
        {
          code: "HAMUR_E5119",
          message: "@hamur/auth: the user session is read-only in WebSocket hooks; write it in an HTTP request",
        },
        {},
      ),
    ])
  })

  test("an ordinary request that carries Upgrade: websocket can still write the session", async () => {
    const response = await call("/api/visit", {
      method: "POST",
      headers: { cookie, upgrade: "websocket", "sec-fetch-site": "same-origin" },
    })
    expect(response.status).toBe(200)
    expect(response.headers.getSetCookie().some((line) => line.startsWith("__Host-hamur-auth="))).toBe(true)
  })
})

test(
  "an error that is not the 401 of a missing user propagates: no login redirect, no 401",
  async () => {
    const app = await createApp(
      {
        "app/pages/index.ts": `export default () => "home";`,
        "server/index.ts": `import { requireUser } from "@hamur/auth/middleware";\nimport { defineServer } from "hamur/server";\nexport default defineServer({ middleware: [{ route: "/admin/**", handler: requireUser }] });\n`,
        "app/env.ts": `import { defineEnv } from "hamur";\nexport default defineEnv({ AUTH_PASSWORD: { default: "" } });\n`,
      },
      `import { env } from "hamur";
import auth from "@hamur/auth";

import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", use: [auth({ session: { password: env("AUTH_PASSWORD") } })] }));`,
    )
    let server: ServedOutput | undefined
    try {
      await linkPackages(app.root)
      await build(await createContext({ rootDir: app.root }))
      server = await serveOutput(app.root, "bun", { HAMUR_KEY: KEY })
      for (const accept of ["text/html", "application/json"]) {
        const response = await fetch(`${server.origin}/admin/x`, { headers: { accept }, redirect: "manual" })
        expect([response.status, response.headers.get("location")], accept).toEqual([500, null])
      }
      const message = JSON.stringify('auth.session.password reads env "AUTH_PASSWORD", which is not set').slice(1, -1)
      for (let i = 0; i < 100 && !server.output().includes(message); i++) await Bun.sleep(20)
      expect(server.output()).toContain(message)
    } finally {
      await server?.stop()
      await app.cleanup()
    }
  },
  TIMEOUT,
)

test("requireUser types ctx.context.user in a handler's middleware", () => {
  const guard = defineMiddleware({}) as typeof requireUser
  defineHandler({
    method: "GET",
    middleware: [guard],
    handler: (_, ctx) => {
      const user: User = ctx.context.user
      return ctx.context.session.id + String(user)
    },
  })
  defineHandler({
    method: "GET",
    handler: (_, ctx) => {
      // @ts-expect-error without requireUser the context has no user
      return ctx.context.user
    },
  })
})
