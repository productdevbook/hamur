import { afterAll, describe, expect, test } from "bun:test"
import { readdir, rm } from "node:fs/promises"
import { createServer } from "node:http"
import type { AddressInfo } from "node:net"
import { join } from "node:path"
import { createApp, serveOutput, type ServedOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import { posix } from "../../../../tests/utils/paths.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const basic = (credentials: string) => `Basic ${Buffer.from(credentials).toString("base64")}`
const CHALLENGE = 'Basic realm="Hamur", charset="UTF-8"'

const files = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "app/pages/admin.ts": `export default () => "<h1>admin rendered</h1>";`,
  "app/pages/about.ts": `export default () => "<h1>about rendered</h1>";`,
  "/admin/api": `export default (event) => ({ user: event.context.basicAuth?.username ?? null });`,
  "/api/open": `export default () => ({ open: true });`,
  "app/pages/exact.ts": `export default () => "<h1>exact rendered</h1>";`,
  "app/pages/lifted/open.ts": `export default () => "<h1>lifted open</h1>";`,
  "public/exact.html": "<p>exact file</p>",
  "public/exact/_search/lang~3Den/_payload.json": `{"text":"exact file"}`,
  "public/admin/secret.txt": "secret file",
  "public/open.txt": "open file",
  "app/env.ts": `import { defineEnv } from "hamur";\nexport default defineEnv({ ADMIN_PASSWORD: { default: "" } });\n`,
}

const rule = { basicAuth: { username: "admin", password: { "~env": "ADMIN_PASSWORD" } } }
const config = (
  preset: string,
  rules: Record<string, unknown> = {
    "/admin/**": rule,
    "/admin": { prerender: true },
    "/about": { prerender: true },
    "/exact": { ...rule, prerender: true },
  },
  extra = "",
) =>
  `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, ${extra}routeRules: ${JSON.stringify(rules)} }));`

/** A GET sent over TCP as written: the client's URL handling does not reach the request target (`//admin/help`). */
async function rawGet(origin: string, target: string): Promise<string> {
  const { hostname, port } = new URL(origin)
  const chunks: Uint8Array[] = []
  const { promise, resolve } = Promise.withResolvers<void>()
  const socket = await Bun.connect({
    hostname,
    port: Number(port),
    socket: { data: (_socket, chunk) => void chunks.push(chunk), close: () => resolve(), error: () => resolve() },
  })
  socket.write(`GET ${target} HTTP/1.1\r\nHost: ${hostname}:${port}\r\nAccept: text/html\r\nConnection: close\r\n\r\n`)
  const timer = setTimeout(() => socket.end(), 3000)
  await promise
  clearTimeout(timer)
  return Buffer.concat(chunks).toString("latin1")
}

const running: Array<{ app?: FakeApp; served?: ServedOutput }> = []
afterAll(async () => {
  for (const { app, served } of running) {
    await served?.stop()
    await app?.cleanup()
  }
})

for (const runtime of ["bun", "node"] as const) {
  describe(`the basicAuth rule on the ${runtime} preset run by ${runtime}`, () => {
    const state: { app?: FakeApp; served?: ServedOutput } = {}
    running.push(state)
    let served: ServedOutput

    test("builds, prerenders the page under the rule and serves with the password from ADMIN_PASSWORD", async () => {
      state.app = await createApp(files, config(runtime))
      await build(await createContext({ rootDir: state.app.root }))
      expect(await Bun.file(join(state.app.root, ".output/public/admin/index.html")).text()).toContain("admin rendered")
      served = state.served = await serveOutput(state.app.root, runtime, { ADMIN_PASSWORD: "s3cret:ü" })
    })

    test("the prerendered page, a public file and an API route under the rule answer 401 without credentials", async () => {
      for (const path of [
        "/admin",
        "/admin/",
        "/admin/index.html",
        "/admin/_payload.json",
        "/admin/secret.txt",
        "/admin/api",
        "/%61dmin",
      ]) {
        const answer = await fetch(`${served.origin}${path}`, {
          headers: { accept: path.endsWith(".json") || path.endsWith("api") ? "application/json" : "text/html" },
        })
        expect([path, answer.status, answer.headers.get("www-authenticate")]).toEqual([path, 401, CHALLENGE])
        expect(await answer.text()).not.toMatch(/admin rendered|secret file/)
      }
    })

    test("an exact-path rule also guards the files that serve its path", async () => {
      for (const path of [
        "/exact",
        "/exact/",
        "/exact/index.html",
        "/exact.html",
        "/exact/_payload.json",
        "/exact/%5Fpayload.json",
        "/exact/_payload%2Ejson",
        "/exact/_search/lang~3Den/_payload.json",
      ]) {
        const answer = await fetch(`${served.origin}${path}`, { headers: { accept: "text/html" } })
        expect([path, answer.status, answer.headers.get("www-authenticate")]).toEqual([path, 401, CHALLENGE])
        expect(await answer.text()).not.toMatch(/exact rendered|exact file/)
      }
      const headers = { authorization: basic("admin:s3cret:ü") }
      expect(await (await fetch(`${served.origin}/exact/index.html`, { headers })).text()).toContain("exact rendered")
      expect((await fetch(`${served.origin}/exact/_payload.json`, { headers })).status).toBe(200)
    })

    test("wrong, malformed and Bearer credentials answer 401", async () => {
      for (const authorization of [
        basic("admin:wrong"),
        basic("admin:s3cret"),
        basic("admin"),
        "Basic %%%",
        "Bearer s3cret",
      ]) {
        const answer = await fetch(`${served.origin}/admin`, { headers: { authorization, accept: "text/html" } })
        expect([authorization, answer.status, answer.headers.get("www-authenticate")]).toEqual([
          authorization,
          401,
          CHALLENGE,
        ])
      }
    })

    test("the right credentials, UTF-8 and a colon in the password included, reach the page, the file and the route", async () => {
      const headers = { authorization: basic("admin:s3cret:ü") }
      const page = await fetch(`${served.origin}/admin`, { headers })
      expect([page.status, await page.text()]).toEqual([200, expect.stringContaining("admin rendered")])
      expect(await (await fetch(`${served.origin}/admin/secret.txt`, { headers })).text()).toBe("secret file")
      expect(await (await fetch(`${served.origin}/admin/api`, { headers })).json()).toEqual({ user: "admin" })
    })

    test("paths outside the rule are left alone", async () => {
      for (const path of ["/", "/about", "/open.txt", "/api/open"]) {
        const answer = await fetch(`${served.origin}${path}`)
        expect([path, answer.status, answer.headers.get("www-authenticate")]).toEqual([path, 200, null])
      }
    })
  })
}

describe("an empty path segment does not lift basicAuth on the bun preset", () => {
  const state: { app?: FakeApp; served?: ServedOutput } = {}
  running.push(state)

  test("/admin//help is served by the catch-all and gets 401; only /admin/help itself is lifted", async () => {
    const pages = {
      "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
      "app/pages/admin/help.ts": `export default () => "<h1>help open</h1>";`,
      "app/pages/admin/[...path].ts": `export default ({ path }) => "<h1>admin catch-all " + path.join("|") + "</h1>";`,
      "app/env.ts": `import { defineEnv } from "hamur";\nexport default defineEnv({ ADMIN_PASSWORD: { default: "" } });\n`,
    }
    state.app = await createApp(pages, config("bun", { "/admin/**": rule, "/admin/help": { basicAuth: false } }))
    await build(await createContext({ rootDir: state.app.root }))
    const served = (state.served = await serveOutput(state.app.root, "bun", { ADMIN_PASSWORD: "s3cret" }))
    const open = await fetch(`${served.origin}/admin/help`, { headers: { accept: "text/html" } })
    expect([open.status, await open.text()]).toEqual([200, expect.stringContaining("help open")])
    for (const path of ["/admin//help", "/admin/help//", "/admin/%2Fhelp"]) {
      const answer = await fetch(`${served.origin}${path}`, { headers: { accept: "text/html" } })
      expect([path, answer.status, answer.headers.get("www-authenticate")]).toEqual([path, 401, CHALLENGE])
      expect(await answer.text()).not.toContain("catch-all")
    }
    const inside = await fetch(`${served.origin}/admin//help`, {
      headers: { accept: "text/html", authorization: basic("admin:s3cret") },
    })
    expect([inside.status, await inside.text()]).toEqual([200, expect.stringContaining("admin catch-all |help")])
    const root = await rawGet(served.origin, "//admin/help")
    expect([root.slice(9, 12), root]).toEqual(["404", expect.not.stringMatching(/help open|catch-all/)])
  })
})

describe("a guarded file in the built function", () => {
  const literal = { "/admin/**": { basicAuth: { username: "admin", password: "a-literal-password" } } }
  const AUTH = { authorization: basic("admin:a-literal-password") }

  test("vercel answers /admin/secret.txt 401 without credentials and the file, private, with them", async () => {
    const app = await createApp(files, config("vercel", literal))
    try {
      await build(await createContext({ rootDir: app.root }))
      expect(await Bun.file(join(app.root, ".vercel/output/static/admin/secret.txt")).exists()).toBe(false)
      const handler = (await import(join(app.root, ".vercel/output/functions/__hamur.func/index.mjs"))).default
      const server = createServer(handler).listen(0, "127.0.0.1")
      await new Promise((resolve) => server.once("listening", resolve))
      try {
        const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/admin/secret.txt`
        const denied = await fetch(url)
        expect([denied.status, denied.headers.get("www-authenticate")]).toEqual([401, CHALLENGE])
        expect(await denied.text()).not.toContain("secret file")
        const allowed = await fetch(url, { headers: AUTH })
        expect([allowed.status, await allowed.text(), allowed.headers.get("cache-control")]).toEqual([
          200,
          "secret file",
          "private, max-age=0, must-revalidate",
        ])
      } finally {
        await new Promise((resolve) => server.close(resolve))
      }
    } finally {
      await app.cleanup()
    }
  }, 60_000)

  test("netlify answers /admin/secret.txt 401 without credentials and the file with them, with .output/ deleted", async () => {
    const app = await createApp(files, config("netlify", literal))
    try {
      await build(await createContext({ rootDir: app.root }))
      expect(await Bun.file(join(app.root, "dist/admin/secret.txt")).exists()).toBe(false)
      await rm(join(app.root, ".output"), { recursive: true, force: true })
      const mod = await import(join(app.root, ".netlify/v1/functions/server/server.mjs"))
      expect(mod.config.includedFiles).toContain("app/guarded/**")
      const denied: Response = await mod.default(new Request("http://x/admin/secret.txt"), {})
      expect(denied.status).toBe(401)
      expect(await denied.text()).not.toContain("secret file")
      const allowed: Response = await mod.default(new Request("http://x/admin/secret.txt", { headers: AUTH }), {})
      expect([allowed.status, await allowed.text()]).toEqual([200, "secret file"])
    } finally {
      await app.cleanup()
    }
  }, 60_000)
})

describe("where the basicAuth rule can run", () => {
  async function outcome(
    preset: string,
    rules: Record<string, unknown>,
    given: Record<string, string> = files,
    extra?: string,
    look?: (root: string) => Promise<unknown>,
  ): Promise<{ error?: string; warnings: string[]; infos: string[]; seen?: unknown }> {
    const app = await createApp(given, config(preset, rules, extra))
    const warnings: string[] = []
    const infos: string[] = []
    const { warn, log } = console
    console.warn = (line: string) => void warnings.push(line)
    console.log = (line: string) => void infos.push(line)
    try {
      await build(await createContext({ rootDir: app.root }))
      return { warnings, infos, seen: await look?.(app.root) }
    } catch (error) {
      return { error: (error as Error).message, warnings, infos }
    } finally {
      console.warn = warn
      console.log = log
      await app.cleanup()
    }
  }

  const protectedRule = { "/admin/**": rule }
  const prerendered = { "/admin/**": rule, "/admin": { prerender: true } }
  const withoutPublic = Object.fromEntries(Object.entries(files).filter(([name]) => !name.startsWith("public/")))
  const STATIC_DIRS: Record<string, string> = { vercel: ".vercel/output/static", netlify: "dist" }
  const staticFiles = (platform: string) => async (root: string) =>
    (await readdir(join(root, STATIC_DIRS[platform]!), { recursive: true })).map((name) => `/${posix(name)}`)
  const guardedLines = (infos: string[]) => infos.filter((line) => line.includes("public file"))

  test("a static build fails, naming the rule", async () => {
    const { error } = await outcome("static", protectedRule)
    expect(error).toContain('Route rule "/admin/**" basicAuth needs a server; the static preset has none')
  })

  for (const platform of ["vercel", "netlify"]) {
    test(`a prerendered page under the rule builds on ${platform} and leaves the platform's files`, async () => {
      const { error, warnings, infos, seen } = await outcome(
        platform,
        prerendered,
        withoutPublic,
        undefined,
        staticFiles(platform),
      )
      expect(error).toBeUndefined()
      expect(warnings.filter((line) => line.includes("basicAuth"))).toEqual([])
      expect(seen).not.toContain("/admin/index.html")
      expect(guardedLines(infos)).toEqual([
        expect.stringMatching(
          new RegExp(
            `^\\[hamur\\] Route rule "/admin/\\*\\*" basicAuth guards .+; the server answers (it|them) after the rule, not the ${platform} platform: .*/admin/index\\.html`,
          ),
        ),
      ])
    })

    test(`a page or a public/ file a rule names by its file is a guarded file on ${platform}`, async () => {
      const page = await outcome(
        platform,
        { "/admin.html": rule, "/admin": { prerender: true } },
        withoutPublic,
        undefined,
        staticFiles(platform),
      )
      expect(page.error).toBeUndefined()
      expect(page.seen).not.toContain("/admin/index.html")
      const file = await outcome(
        platform,
        { "/files/:name(.*\\.pdf)": rule },
        { ...withoutPublic, "public/files/a.pdf": "x", "public/files/a.txt": "y" },
        undefined,
        staticFiles(platform),
      )
      expect(file.error).toBeUndefined()
      expect(file.seen).not.toContain("/files/a.pdf")
      expect(file.seen).toContain("/files/a.txt")
    })

    test(`public/ files under the rule make one info line per rule on ${platform}, and no warning`, async () => {
      const { error, warnings, infos, seen } = await outcome(
        platform,
        protectedRule,
        { ...files, "public/admin/other.txt": "o" },
        undefined,
        staticFiles(platform),
      )
      expect(error).toBeUndefined()
      expect(warnings.filter((line) => line.includes("basicAuth"))).toEqual([])
      expect(seen).not.toContain("/admin/secret.txt")
      expect(seen).toContain("/open.txt")
      expect(guardedLines(infos)).toEqual([
        `[hamur] Route rule "/admin/**" basicAuth guards 2 public files; the server answers them after the rule, not the ${platform} platform: /admin/other.txt, /admin/secret.txt`,
      ])
    })
  }

  test("no file under the rule, no info line on vercel and netlify", async () => {
    for (const platform of ["vercel", "netlify"]) {
      const { error, infos } = await outcome(platform, protectedRule, withoutPublic)
      expect([platform, error, guardedLines(infos)]).toEqual([platform, undefined, []])
    }
  })

  test("a prerendered page and a public/ file under the rule build on cloudflare without a warning", async () => {
    for (const [rules, given] of [
      [prerendered, withoutPublic],
      [protectedRule, files],
    ] as const) {
      const { error, warnings } = await outcome("cloudflare", rules, given)
      expect([error, warnings.filter((line) => line.includes("basicAuth"))]).toEqual([undefined, []])
    }
  })

  for (const platform of ["vercel", "netlify"]) {
    test(`basicAuth: false on a path keeps its page and files with the ${platform} platform`, async () => {
      const rules = { "/lifted/**": rule, "/lifted/open/**": { basicAuth: false }, "/lifted/open": { prerender: true } }
      const { error, infos, seen } = await outcome(
        platform,
        rules,
        { ...withoutPublic, "public/lifted/open/extra.txt": "x" },
        undefined,
        staticFiles(platform),
      )
      expect([platform, error]).toEqual([platform, undefined])
      expect(seen).toContain("/lifted/open/extra.txt")
      expect(guardedLines(infos)).toEqual([])
    })

    test(`a whole-site rule takes the /_hamur/ bundles from the ${platform} platform too`, async () => {
      const { error, warnings, infos, seen } = await outcome(
        platform,
        { "/**": rule },
        withoutPublic,
        undefined,
        staticFiles(platform),
      )
      expect(error).toBeUndefined()
      expect(warnings.filter((line) => line.includes("basicAuth"))).toEqual([])
      expect((seen as string[]).filter((name) => name.startsWith("/_hamur/") && name.endsWith(".js"))).toEqual([])
      expect(guardedLines(infos)).toEqual([
        expect.stringMatching(/^\[hamur\] Route rule "\/\*\*" basicAuth guards \d+ public files; /),
      ])
    })
  }

  test("a bun build with a prerendered page is quiet", async () => {
    const { error, warnings } = await outcome("bun", prerendered)
    expect([error, warnings.filter((line) => line.includes("basicAuth"))]).toEqual([undefined, []])
  })

  test("an env name app/env.ts does not declare fails the config", async () => {
    const { "app/env.ts": _, ...undeclared } = withoutPublic
    const { error } = await outcome("bun", protectedRule, undeclared)
    expect(error).toContain(
      'routeRules["/admin/**"].basicAuth.password reads env "ADMIN_PASSWORD", which app/env.ts does not declare',
    )
  })

  test("a literal password warns at build and is not an error", async () => {
    const { error, warnings } = await outcome(
      "bun",
      { "/admin/**": { basicAuth: { username: "a", password: "literal" } } },
      withoutPublic,
      "",
    )
    expect(error).toBeUndefined()
    expect(warnings.filter((line) => line.includes("basicAuth"))).toEqual([
      "[hamur] " +
        diagnostic(
          "HAMUR_W2044",
          'Route rule "/admin/**" basicAuth.password is a literal in the config file, which ends up in the repository; use env("NAME")',
        ),
    ])
  })

  test("a malformed rule fails the config", async () => {
    const { error } = await outcome("bun", { "/admin/**": { basicAuth: { username: "a" } } }, withoutPublic, "")
    expect(error).toContain(
      'routeRules["/admin/**"].basicAuth must be false or { username: string, password: string | env("NAME"), realm?: string }',
    )
  })
})
