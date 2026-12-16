import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import auth from "../packages/auth/src/index.ts"
import { buildFixture, writeDoorFiles, type Fixture } from "./utils/app.ts"

const LIBRARIES = ["react", "vue", "preact", "svelte", "solid", "html"]
const KEY = Buffer.from(new Uint8Array(32).fill(9)).toString("base64url")
const TIMEOUT = 120_000

process.env.HAMUR_KEY ??= KEY

const root = (html: string) => html.match(/<div id="__hamur">([\s\S]*?)<\/div><script/)?.[1] ?? ""
const paragraphs = (html: string) =>
  [...root(html).matchAll(/<p(?: [^>]*)?>([\s\S]*?)<\/p>/g)].map((match) => match[1]!.replace(/<!--[\s\S]*?-->/g, ""))
const payload = (html: string) =>
  html.match(/<script type="application\/json" id="__hamur_payload"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? ""

async function login(app: Fixture): Promise<string> {
  const response = await app.fetch("/login", { method: "POST" })
  expect(response.status).toBe(200)
  const cookie = response.headers.get("set-cookie")?.split(";")[0]
  if (!cookie) throw new Error("POST /login set no cookie")
  return cookie
}

describe.each(LIBRARIES)("auth-%s", (library) => {
  let app: Fixture
  let cookie: string
  const page = async (path: string, withCookie = true) => {
    const response = await app.fetch(path, { headers: { accept: "text/html", ...(withCookie ? { cookie } : {}) } })
    return { response, html: await response.text() }
  }

  beforeAll(async () => {
    app = await buildFixture(`auth-${library}`)
    cookie = await login(app)
  }, TIMEOUT)

  afterAll(() => app?.close())

  test("/ renders Welcome ada in SSR and puts the public session in the module payload", async () => {
    const { response, html } = await page("/")
    expect(response.status).toBe(200)
    expect(paragraphs(html)).toEqual(["Welcome ada"])
    expect(payload(html)).toContain('"auth"')
    expect(payload(html)).toContain('"ada"')
    expect(html).not.toContain("secret-token-of-ada")
    expect(response.headers.get("cache-control")).toBe("private, no-store")
    expect(response.headers.get("vary")?.split(/,\s*/)).toContain("Cookie")
  })

  test("without a cookie / renders logged out and the payload holds { session: null }", async () => {
    const { response, html } = await page("/", false)
    expect(paragraphs(html)).toEqual(["Logged out"])
    expect(payload(html)).toContain('"auth"')
    expect(response.headers.get("set-cookie")).toBeNull()
    expect(response.headers.get("cache-control")).toBeNull()
  })

  test("a page under an swr rule is anonymous: no user data and no auth payload, though the request has the cookie", async () => {
    const { response, html } = await page("/cached")
    expect(response.status).toBe(200)
    expect(response.headers.get("cache-control")).toStartWith("public")
    expect(paragraphs(html)).toEqual(["Loading session"])
    expect(html).not.toMatch(/\bada\b/)
    expect(payload(html)).not.toContain('"auth"')
  })

  test("logged out, a direct load of /admin under requireUser answers 302 to /login?redirect=%2Fadmin, and a JSON request 401", async () => {
    const document = await app.fetch("/admin", { headers: { accept: "text/html" }, redirect: "manual" })
    expect(document.status).toBe(302)
    expect(document.headers.get("location")).toBe("/login?redirect=%2Fadmin")
    expect(await document.text()).toBe("")
    const query = await app.fetch("/admin?tab=1", { headers: { accept: "text/html" }, redirect: "manual" })
    expect(query.headers.get("location")).toBe("/login?redirect=%2Fadmin%3Ftab%3D1")
    const json = await app.fetch("/admin", { headers: { accept: "application/json" } })
    expect(json.status).toBe(401)
    expect(((await json.json()) as { message: string }).message).toBe("Unauthorized")
    const login = await page("/login?redirect=%2Fadmin", false)
    expect(login.response.status).toBe(200)
    expect(login.html).toContain("Login")
  })

  test("logged in, /admin renders, and /login sends the visitor to the redirect query when it is an app path, else to /", async () => {
    const admin = await page("/admin")
    expect(admin.response.status).toBe(200)
    expect(admin.html).toContain("<h1>Admin</h1>")
    const go = async (path: string) =>
      (await app.fetch(path, { headers: { accept: "text/html", cookie }, redirect: "manual" })).headers.get("location")
    expect(await go("/login?redirect=%2Fadmin")).toBe("/admin")
    expect(await go("/login?redirect=%2Fadmin%3Ftab%3D1")).toBe("/admin?tab=1")
    for (const target of [
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "/\t/evil.example",
      "javascript:alert(1)",
    ]) {
      expect(await go(`/login?redirect=${encodeURIComponent(target)}`), target).toBe("/")
    }
    expect(await go("/login")).toBe("/")
  })

  test("a prerendered page serves the placeholder and no user data", async () => {
    const { response, html } = await page("/static")
    expect(response.status).toBe(200)
    expect(paragraphs(html)).toEqual(["Loading session"])
    expect(html).not.toMatch(/\bada\b/)
    expect(payload(html)).not.toContain('"auth"')
  })
})

describe("auth-react · loadStrategy", () => {
  for (const loadStrategy of ["client-only", "none"] as const) {
    test(
      `"${loadStrategy}" never reads the session on the server`,
      async () => {
        const app = await buildFixture("auth-react", { config: { use: [auth({ loadStrategy })] } })
        try {
          const cookie = await login(app)
          const html = await (await app.fetch("/", { headers: { accept: "text/html", cookie } })).text()
          expect(paragraphs(html)).toEqual(["Logged out"])
          expect(html).not.toMatch(/\bada\b/)
          expect(payload(html)).not.toContain('"auth"')
        } finally {
          await app.close()
        }
      },
      TIMEOUT,
    )
  }
})

describe("auth-react · the render's headers and failures", () => {
  test(
    "a logged-in render answers private, no-store and Vary: Cookie over a route-rule headers value; a logged-out one keeps the rule's",
    async () => {
      const app = await buildFixture("auth-react", {
        config: {
          routeRules: { "/": { headers: { "cache-control": "public, max-age=60", vary: "Accept-Language" } } },
        } as never,
      })
      try {
        const cookie = await login(app)
        const personal = await app.fetch("/", { headers: { accept: "text/html", cookie } })
        expect(paragraphs(await personal.text())).toEqual(["Welcome ada"])
        expect(personal.headers.get("cache-control")).toBe("private, no-store")
        expect(personal.headers.get("vary")).toBe("Accept-Language, Cookie")
        const anonymous = await app.fetch("/", { headers: { accept: "text/html" } })
        expect(paragraphs(await anonymous.text())).toEqual(["Logged out"])
        expect(anonymous.headers.get("cache-control")).toBe("public, max-age=60")
        expect(anonymous.headers.get("vary")).toBe("Accept-Language")
      } finally {
        await app.close()
      }
    },
    TIMEOUT,
  )

  test(
    "a throwing auth:session:fetch leaves the page 200 with no auth entry, and the endpoint answers the error",
    async () => {
      const app = await buildFixture("auth-react", {
        prepare: (root) =>
          writeDoorFiles(root, {
            "plugin banned": `import { createError, definePlugin } from "hamur/server";
export default definePlugin((server) => {
  server.hooks.hook("auth:session:fetch", () => {
    throw createError({ status: 403, message: "Banned" });
  });
});`,
          }),
      })
      try {
        const cookie = await login(app)
        for (let i = 0; i < 2; i++) {
          const response = await app.fetch("/", { headers: { accept: "text/html", cookie } })
          const html = await response.text()
          expect(response.status).toBe(200)
          expect(paragraphs(html)).toEqual(["Logged out"])
          expect(payload(html)).not.toContain('"auth"')
          expect(html).not.toMatch(/\bada\b/)
        }
        expect((await app.fetch("/_hamur/auth/session", { headers: { cookie } })).status).toBe(403)
      } finally {
        await app.close()
      }
    },
    TIMEOUT,
  )
})
