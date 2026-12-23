import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, serveOutput, type ServedOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { readBody } from "./body.ts"
import { parseCookies, serializeCookie } from "../shared/cookie.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { createEvent } from "./event.ts"
import { getQuery } from "./utils.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const SECRET = "TOP SECRET 7f3a"
const PASSWORD = "a-session-password-of-at-least-32-chars"

const files = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "public/robots.txt": "User-agent: *\n",
  "secret.txt": SECRET,
  "/api/go": `import { getQuery, sendRedirect } from "hamur/server";
export default (event) => sendRedirect(event, String(getQuery(event).to ?? "/"));`,
  "/api/cookie": `import { getQuery, setCookie } from "hamur/server";
export default (event) => { setCookie(event, "pref", String(getQuery(event).v ?? "")); return "ok"; };`,
  "/api/header": `import { getQuery, setHeader } from "hamur/server";
export default (event) => { setHeader(event, "x-echo", String(getQuery(event).v ?? "")); return "ok"; };`,
  "POST /api/echo": `import { readBody } from "hamur/server";
export default async (event) => ({ size: JSON.stringify(await readBody(event)).length });`,
  "/api/boom": `export default () => { throw new Error("db password is ${SECRET}"); };`,
  "/api/session": `import { useSession } from "hamur/server";
export default async (event) => {
  const session = await useSession(event, { password: ${JSON.stringify(PASSWORD)} });
  if (event.url.searchParams.has("set")) await session.update({ role: "admin" });
  return { role: session.data.role ?? null };
};`,
}

/** One raw HTTP/1.1 request over TCP, so the request target reaches the server exactly as written. */
async function raw(origin: string, head: string, body: Uint8Array | string = ""): Promise<string> {
  const { hostname, port } = new URL(origin)
  const chunks: Uint8Array[] = []
  const { promise, resolve } = Promise.withResolvers<void>()
  const socket = await Bun.connect({
    hostname,
    port: Number(port),
    socket: {
      data: (_socket, chunk) => void chunks.push(chunk),
      close: () => resolve(),
      error: () => resolve(),
    },
  })
  socket.write(`${head}\r\nHost: ${hostname}:${port}\r\nConnection: close\r\n\r\n`)
  if (body.length) socket.write(body)
  const timer = setTimeout(() => socket.end(), 3000)
  await promise
  clearTimeout(timer)
  return Buffer.concat(chunks).toString("latin1")
}

const statusOf = (response: string) => Number(response.slice(9, 12))
const headBlock = (response: string) => response.slice(0, response.indexOf("\r\n\r\n")).toLowerCase()

for (const runtime of ["bun", "node"] as const) {
  describe(`security of the ${runtime} preset served by ${runtime}`, () => {
    let app: FakeApp
    let served: ServedOutput

    beforeAll(async () => {
      app = await createApp(
        files,
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${runtime}", server: { maxBodySize: 1024 } }));`,
      )
      await Bun.write(join(app.root, ".output-secret.txt"), SECRET)
      await build(await createContext({ rootDir: app.root }))
      await Bun.write(join(app.root, ".output/secret.txt"), SECRET)
      served = await serveOutput(app.root, runtime)
    }, 30_000)

    afterAll(async () => {
      await served?.stop()
      await app?.cleanup()
    })

    test("static serving never leaves .output/public, whatever the request target", async () => {
      expect(statusOf(await raw(served.origin, "GET /robots.txt HTTP/1.1"))).toBe(200)
      const targets = [
        "/../secret.txt",
        "/../../secret.txt",
        "/%2e%2e/secret.txt",
        "/%2E%2E/%2e%2e/secret.txt",
        "/..%2fsecret.txt",
        "/..%2Fserver%2Findex.mjs",
        "/%2e%2e%2fserver%2findex.mjs",
        "/..%5csecret.txt",
        "/.%2e/secret.txt",
        "//secret.txt",
        "/robots.txt%00.png",
        "/_hamur/../../secret.txt",
        "/_hamur/%2e%2e/%2e%2e/server/index.mjs",
        `http://example.com/../secret.txt`,
        "/..\\secret.txt",
      ]
      for (const target of targets) {
        const response = await raw(served.origin, `GET ${target} HTTP/1.1`)
        expect(response).not.toContain(SECRET)
        expect(response).not.toContain("createAppHandler")
        expect([400, 404]).toContain(statusOf(response))
      }
    })

    test("a redirect target with CR/LF cannot add a header: CR and LF are dropped from Location", async () => {
      const response = await raw(served.origin, "GET /api/go?to=/x%0d%0aset-cookie:%20injected=1 HTTP/1.1")
      expect(statusOf(response)).toBe(302)
      expect(
        headBlock(response)
          .split("\r\n")
          .filter((line) => line.startsWith("set-cookie")),
      ).toEqual([])
      expect(headBlock(response)).toContain("location: /xset-cookie: injected=1")
      const fine = await raw(served.origin, "GET /api/go?to=/next HTTP/1.1")
      expect(statusOf(fine)).toBe(302)
      expect(headBlock(fine)).toContain("location: /next")
    })

    test("sendRedirect keeps a path on this origin and refuses other origins and other schemes", async () => {
      for (const to of ["/next", `${served.origin}/a`]) {
        const response = await raw(served.origin, `GET /api/go?to=${to} HTTP/1.1`)
        expect(statusOf(response)).toBe(302)
        expect(headBlock(response)).toContain(`location: ${to.toLowerCase()}\r\n`)
      }
      for (const to of [
        "//evil.com",
        "/%5Cevil.com",
        "%5C%5Cevil.com/x",
        "%09//evil.com",
        "http:evil.com",
        "http:/evil.com",
        "HTTPS:evil.com",
        "%20http:%5Cevil.com",
        "https://ok.example/x",
        "javascript:alert(1)",
        "JaVaScRiPt:alert(1)",
        "data:text/html,x",
        "%20javascript:alert(1)",
      ]) {
        for (const head of [
          `GET /api/go?to=${to} HTTP/1.1`,
          `GET /api/go?to=${to} HTTP/1.1\r\nX-Forwarded-Proto: https`,
        ]) {
          const response = await raw(served.origin, head)
          expect(statusOf(response)).toBe(/javascript:|data:/i.test(to) ? 400 : 500)
          expect(headBlock(response)).not.toContain("location:")
        }
      }
    })

    test("a cookie value with CR/LF or ; is encoded into the one set-cookie line", async () => {
      const response = await raw(
        served.origin,
        "GET /api/cookie?v=a%0d%0aset-cookie:%20injected=1;%20Domain=evil.test HTTP/1.1",
      )
      const lines = headBlock(response)
        .split("\r\n")
        .filter((line) => line.startsWith("set-cookie:"))
      expect(lines).toEqual(["set-cookie: pref=a%0d%0aset-cookie%3a%20injected%3d1%3b%20domain%3devil.test; path=/"])
    })

    test("a header value with CR/LF is refused, not split", async () => {
      const response = await raw(served.origin, "GET /api/header?v=a%0d%0ax-injected:%201 HTTP/1.1")
      expect(statusOf(response)).toBe(500)
      expect(headBlock(response)).not.toContain("x-injected")
    })

    test("bodies above server.maxBodySize are 413, by Content-Length and when chunked", async () => {
      const small = JSON.stringify({ a: "x".repeat(100) })
      const ok = await raw(
        served.origin,
        `POST /api/echo HTTP/1.1\r\nContent-Type: application/json\r\nContent-Length: ${small.length}`,
        small,
      )
      expect(statusOf(ok)).toBe(200)
      const big = JSON.stringify({ a: "x".repeat(2000) })
      const declared = await raw(
        served.origin,
        `POST /api/echo HTTP/1.1\r\nContent-Type: application/json\r\nContent-Length: ${big.length}`,
        big,
      )
      expect(statusOf(declared)).toBe(413)
      const chunks = `${(600).toString(16)}\r\n${"x".repeat(600)}\r\n${(600).toString(16)}\r\n${"x".repeat(600)}\r\n0\r\n\r\n`
      const chunked = await raw(
        served.origin,
        "POST /api/echo HTTP/1.1\r\nContent-Type: text/plain\r\nTransfer-Encoding: chunked",
        chunks,
      )
      expect(statusOf(chunked)).toBe(413)
    })

    test("an error in production answers 500 without its message or stack", async () => {
      for (const accept of ["application/json", "text/html"]) {
        const response = await raw(served.origin, `GET /api/boom HTTP/1.1\r\nAccept: ${accept}`)
        expect(statusOf(response)).toBe(500)
        expect(response).not.toContain(SECRET)
        expect(response).not.toMatch(/\bat .*\.(mjs|ts):\d+/)
      }
    })

    test("a tampered or foreign session cookie reads as an empty session", async () => {
      const set = await fetch(`${served.origin}/api/session?set`)
      const cookie = set.headers.getSetCookie()[0]!.split(";")[0]!
      expect(await (await fetch(`${served.origin}/api/session`, { headers: { cookie } })).json()).toEqual({
        role: "admin",
      })
      const [name, value] = [cookie.slice(0, cookie.indexOf("=")), cookie.slice(cookie.indexOf("=") + 1)]
      const middle = Math.floor(value.length / 2)
      const flipped = `${value.slice(0, middle)}${value[middle] === "A" ? "B" : "A"}${value.slice(middle + 1)}`
      for (const forged of [`${name}=${flipped}`, `${name}=${value.slice(0, -4)}`, `${name}=${value}x`, `${name}=`]) {
        expect(await (await fetch(`${served.origin}/api/session`, { headers: { cookie: forged } })).json()).toEqual({
          role: null,
        })
      }
    })
  })
}

const own = (object: unknown, key: string): unknown => Object.getOwnPropertyDescriptor(object, key)?.value

describe("prototype pollution through request input", () => {
  const event = (body: string, type: string) =>
    createEvent(new Request("http://localhost/", { method: "POST", body, headers: { "content-type": type } }))

  test("readBody of JSON keeps __proto__ and constructor as own data", async () => {
    const value = await readBody<Record<string, unknown>>(
      event('{"__proto__":{"polluted":1},"constructor":{"prototype":{"polluted":1}}}', "application/json"),
    )
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
    expect(Object.getPrototypeOf(value)).toBe(Object.prototype)
    expect(Object.hasOwn(value!, "__proto__")).toBe(true)
  })

  test("readBody of a form keeps __proto__, constructor and toString as own fields", async () => {
    const value = await readBody<Record<string, unknown>>(
      event(
        "__proto__=a&__proto__=b&constructor=c&toString=d&__proto__[polluted]=1",
        "application/x-www-form-urlencoded",
      ),
    )
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
    expect(Object.getPrototypeOf(value)).toBe(Object.prototype)
    expect(own(value, "__proto__")).toEqual(["a", "b"])
    expect(own(value, "constructor")).toBe("c")
    expect(own(value, "toString")).toBe("d")
  })

  test("getQuery keeps __proto__, constructor and toString as own strings", () => {
    const query = getQuery(
      createEvent(new Request("http://localhost/?__proto__=a&constructor=b&toString=c&toString=d&x=1")),
    )
    expect(Object.getPrototypeOf(query)).toBe(Object.prototype)
    expect(own(query, "__proto__")).toBe("a")
    expect(own(query, "constructor")).toBe("b")
    expect(own(query, "toString")).toEqual(["c", "d"])
    expect(query.x).toBe("1")
  })

  test("parseCookies keeps __proto__ as an own value", () => {
    const cookies = parseCookies("__proto__=a; constructor=b")
    expect(Object.getPrototypeOf(cookies)).toBe(Object.prototype)
    expect(own(cookies, "__proto__")).toBe("a")
    expect(own(cookies, "constructor")).toBe("b")
  })
})

describe("cookie attributes", () => {
  test("names and attributes that could break the header are refused", () => {
    expect(() => serializeCookie("a\r\nb", "v")).toThrow(DiagnosticError)
    expect(() => serializeCookie("a;b", "v")).toThrow(DiagnosticError)
    expect(() => serializeCookie("a", "v", { path: "/;Domain=evil" })).toThrow(DiagnosticError)
    expect(() => serializeCookie("a", "v", { domain: "x\r\ny" })).toThrow(DiagnosticError)
    expect(() => serializeCookie("a", "v", { sameSite: "lax\r\nx-injected: 1" as "lax" })).toThrow(DiagnosticError)
    expect(() => serializeCookie("a", "v", { sameSite: "bogus" as "lax" })).toThrow('Invalid cookie sameSite "bogus"')
    expect(() => serializeCookie("a", "v", { sameSite: "__proto__" as "lax" })).toThrow(DiagnosticError)
    expect(serializeCookie("a", "v", { sameSite: "Lax" as "lax" })).toBe("a=v; Path=/; SameSite=Lax")
    expect(serializeCookie("a", "v", { sameSite: "STRICT" as "lax" })).toBe("a=v; Path=/; SameSite=Strict")
    expect(serializeCookie("a", "v", { sameSite: "none", secure: true })).toBe("a=v; Path=/; Secure; SameSite=None")
    expect(serializeCookie("a", "v; Domain=evil")).toBe("a=v%3B%20Domain%3Devil; Path=/")
  })
})

describe("route rule redirects at build time", () => {
  const apps: FakeApp[] = []
  afterAll(async () => {
    await Promise.all(apps.map((app) => app.cleanup()))
  })

  async function buildWith(preset: string, routeRules: Record<string, unknown>): Promise<FakeApp> {
    const app = await createApp(
      { "app/pages/index.ts": `export default () => "<h1>home</h1>";` },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, routeRules: ${JSON.stringify(routeRules)} }));`,
    )
    apps.push(app)
    await build(await createContext({ rootDir: app.root }))
    return app
  }

  for (const preset of ["bun", "node", "vercel", "netlify", "cloudflare"]) {
    test(`${preset}: a target the request could point elsewhere, or a bad scheme, fails the build naming the rule`, async () => {
      for (const [pattern, to] of [
        ["/go/**", "/**"],
        ["/go/**", "**"],
        ["/go/**", "//**"],
        ["/go/**", "\\**"],
        ["/go/**", "https://**"],
        ["/go/**", "\t/**"],
      ]) {
        await expect(buildWith(preset, { [pattern]: { redirect: to } })).rejects.toThrow(
          `Route rule "${pattern}" redirect: Redirect target ${JSON.stringify(to)} starts with **`,
        )
      }
      for (const to of ["https://docs.example.com**", "HTTP://a.b\\**"]) {
        await expect(buildWith(preset, { "/go/**": { redirect: to } })).rejects.toThrow(
          'Route rule "/go/**" redirect: Redirect target',
        )
      }
      await buildWith(preset, {
        "/ok/**": { redirect: "https://docs.example.com/**" },
        "/ok2/**": { redirect: "https://a.b/**?x=**" },
      })
      await expect(
        buildWith(preset, { "/mail": { redirect: { to: "mailto:a@b.test", status: 301 } } }),
      ).rejects.toThrow('Route rule "/mail" redirect: Redirect target "mailto:a@b.test" uses the scheme "mailto:"')
      await expect(buildWith(preset, { "/x": { redirect: "javascript:alert(1)" } })).rejects.toThrow(
        'Route rule "/x" redirect',
      )
    })
  }

  test("_redirects files and Vercel config.json get the target as the server sends it (// collapsed, ** kept after its own path); a literal target stays with the Vercel function", async () => {
    const rules = {
      "/docs/**": { redirect: "//docs.example.com/**" },
      "/home": { redirect: "//evil.com" },
      "/new/**": { redirect: "https://new.example/**" },
    }
    const vercel = await buildWith("vercel", rules)
    const routes = (
      (await Bun.file(join(vercel.root, ".vercel/output/config.json")).json()) as {
        routes: Array<{ headers?: { location?: string } }>
      }
    ).routes
    expect(routes.flatMap((route) => route.headers?.location ?? []).sort()).toEqual([
      "/docs.example.com",
      "/docs.example.com/$1",
      "https://new.example",
      "https://new.example/$1",
    ])
    const netlify = await buildWith("netlify", rules)
    const redirects = await Bun.file(join(netlify.root, "dist/_redirects")).text()
    expect(redirects).toContain("/docs/* /docs.example.com/:splat 307")
    expect(redirects).toContain("/home /evil.com 307")
    expect(redirects).not.toMatch(/ \/\//)
    const cloudflare = await buildWith("cloudflare", rules)
    expect(await Bun.file(join(cloudflare.root, ".output/public/_redirects")).text()).toBe(redirects)
  })
})
