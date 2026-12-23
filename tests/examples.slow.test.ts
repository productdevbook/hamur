import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { cp, mkdir, mkdtemp, readFile, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { providerStub } from "../packages/auth/test/oauth.ts"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { linkPackages, serveOutput } from "./utils/app.ts"
import { link } from "./utils/links.ts"
import { fs, memory } from "../packages/hamur/src/storage/index.ts"

const EXAMPLES = join(import.meta.dir, "../examples")
const REPO = join(import.meta.dir, "..")
const roots: string[] = []

/** The packages an example lists besides Hamur's own are installed at the repository root, so its temp copy gets symlinks to them. */
async function linkDependencies(root: string, name: string): Promise<void> {
  const manifest = JSON.parse(await readFile(join(EXAMPLES, name, "package.json"), "utf8")) as {
    dependencies?: Record<string, string>
    devDependencies?: Record<string, string>
  }
  for (const dep of Object.keys({ ...manifest.dependencies, ...manifest.devDependencies })) {
    if (dep === "hamur" || dep.startsWith("@hamur/")) continue
    const target = join(root, "node_modules", dep)
    if (existsSync(target)) continue
    const source = [join(EXAMPLES, name, "node_modules", dep), join(REPO, "node_modules", dep)].find(existsSync)
    if (!source) continue
    await mkdir(dirname(target), { recursive: true })
    await symlink(source, target).catch(() => {})
  }
}

interface Example {
  root: string
  fetch(path: string, init?: RequestInit): Promise<Response>
}

async function copyExample(name: string): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), `hamur-example-${name.replace(/\//g, "-")}-`))
  roots.push(root)
  await cp(join(EXAMPLES, name), root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur|\.data)$/.test(source),
  })
  await linkPackages(root)
  return root
}

/** `inRoot` builds with the example as the working directory: `defineDocs({ dir })` of fumadocs-mdx reads its folder from there. */
async function buildExample(name: string, overrides: Record<string, unknown> = {}, inRoot = false): Promise<Example> {
  const root = await copyExample(name)
  if (inRoot) {
    await linkDependencies(root, name)
    process.chdir(root)
  }
  await build(await createContext({ rootDir: root, overrides }))
  let mod: Promise<{ default: { fetch(request: Request): Promise<Response> } }> | undefined
  return {
    root,
    fetch: async (path, init) =>
      (await (mod ??= import(join(root, ".output/server/index.mjs")))).default.fetch(
        new Request(new URL(path, "http://localhost"), init),
      ),
  }
}

afterAll(() => Promise.all(roots.map((root) => rm(root, { recursive: true, force: true }))))

describe("<library>-basic", () => {
  for (const library of ["react", "vue", "preact", "svelte", "solid", "qwik", "html"]) {
    test(`${library}: builds, renders the pages and answers the API route`, async () => {
      const app = await buildExample(`${library}-basic`)

      const home = await app.fetch("/")
      expect(home.status).toBe(200)
      const html = (await home.text()).replace(/<!--.*?-->/g, "")
      expect(html).toContain(`<h1${library === "qwik" ? " :" : ""}>${library}-basic</h1>`)
      expect(html).toContain("<title>Home</title>")
      expect(html).toContain('<html lang="en"')
      expect(html).toContain("Route: /")
      if (library !== "html") expect(html).toContain("Count 0")

      const post = await app.fetch("/blog/hello")
      expect(post.status).toBe(200)
      expect(await post.text()).toContain("Post hello")

      const api = await app.fetch("/api/hello")
      expect(await api.json()).toEqual({ message: `Hello from ${library}-basic` })
    })
  }
})

describe("from-react-router", () => {
  test("renders a contact from its read and answers 404 for a missing one", async () => {
    const app = await buildExample("from-react-router")
    const html = { accept: "text/html" }

    const found = await app.fetch("/contacts/ada", { headers: html })
    expect(found.status).toBe(200)
    const page = (await found.text()).replace(/<!--.*?-->/g, "")
    expect(page).toContain("<h1>Ada Lovelace</h1>")
    expect(page).toContain("<title>Ada Lovelace</title>")

    const missing = await app.fetch("/contacts/nobody", { headers: html })
    expect(missing.status).toBe(404)
  }, 120_000)
})

describe("render-modes", () => {
  const key = process.env.HAMUR_KEY
  beforeAll(() => {
    process.env.HAMUR_KEY = Buffer.from(new Uint8Array(32).fill(5)).toString("base64url")
  })
  afterAll(() => {
    if (key === undefined) delete process.env.HAMUR_KEY
    else process.env.HAMUR_KEY = key
  })

  for (const library of ["react", "vue", "preact", "svelte", "solid", "html"]) {
    test(`${library}: builds and answers a page for each mode`, async () => {
      const app = await buildExample(`render-modes/${library}`)
      const page = async (path: string) => {
        const response = await app.fetch(path, { headers: { accept: "text/html" } })
        expect(response.status, path).toBe(200)
        return (await response.text()).replace(/<!--[\s\S]*?-->/g, "")
      }

      expect(await page("/")).toContain(`Render modes (${library})`)

      const streamed = await page("/streamed")
      expect(streamed).toContain("Lamp")
      expect(streamed).toContain("Bright")

      await page("/spa")
      expect(await page("/data-only")).toContain("dataOnly")
      expect(await Bun.file(join(app.root, ".output/public/prerendered/index.html")).text()).toContain("Prerendered")
      expect(await page("/cached")).toContain("Cached")
      expect(await page("/server-only")).toContain("Server-only")

      const scriptFree = await page("/script-free")
      expect(scriptFree).toContain("Script-free")
      expect(scriptFree).not.toContain('type="module"')

      const island = await page("/island")
      expect(island).toContain("<hamur-island")
      expect(island).toContain("Likes 2")

      const serverIsland = await page("/server-island")
      expect(serverIsland).toContain("<hamur-server-island")
      expect(serverIsland).toContain("Loading your cart")

      if (library === "react") {
        const served = await serveOutput(app.root, "bun")
        try {
          const shell = await fetch(`${served.origin}/shell`, { headers: { accept: "text/html" } })
          expect(shell.headers.get("cache-control")).toBe("private, no-store")
          const text = await shell.text()
          expect(text).toContain("Lamp")
          expect(text).toContain("Checking stock")
        } finally {
          await served.stop()
        }
      }
    }, 120_000)
  }
})

describe("html-basic", () => {
  test("escapes the route parameter, the handler data and the route path", async () => {
    const app = await buildExample("html-basic")

    const attack = await app.fetch("/blog/%3Cscript%3Ealert(1)%3C%2Fscript%3E")
    expect(attack.status).toBe(200)
    const html = await attack.text()
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;")
    expect(html).not.toContain("<script>alert(1)")

    expect(await (await app.fetch("/")).text()).toContain("Route: /")
  })

  test("interpolates only escapeHtml, Link and Outlet calls in its pages and layout", async () => {
    const files = new Bun.Glob("app/**/*.ts").scan({ cwd: join(EXAMPLES, "html-basic") })
    for await (const file of files) {
      const text = await Bun.file(join(EXAMPLES, "html-basic", file)).text()
      for (const [, expression] of text.matchAll(/\$\{(.*?)\}/g))
        expect(expression, file).toMatch(/^(escapeHtml|Link|Outlet)\(/)
    }
  })
})

describe("content-i18n", () => {
  test("serves each locale's collection and shows the default locale's entry where a locale has none", async () => {
    const app = await buildExample("content-i18n")
    const html = { accept: "text/html" }
    const page = async (path: string) => {
      const response = await app.fetch(path, { headers: html })
      expect(response.status, path).toBe(200)
      return (await response.text()).replace(/<!--[\s\S]*?-->/g, "")
    }

    expect(await page("/")).toContain("Welcome")
    expect(await page("/about")).toContain("About Hamur")
    expect(await page("/guide")).not.toContain('class="fallback"')

    expect(await page("/fr")).toContain("Bienvenue")
    const about = await page("/fr/about")
    expect(about).toContain("À propos de Hamur")
    expect(about).not.toContain("About Hamur")
    expect(about).not.toContain('class="fallback"')

    const guide = await page("/fr/guide")
    expect(guide).toContain("This page has no French file")
    expect(guide).toContain('<p class="fallback" lang="fr">')
    expect(guide).toContain('lang="en"')

    expect((await app.fetch("/fr/nope", { headers: html })).status).toBe(404)
    expect((await app.fetch("/nope", { headers: html })).status).toBe(404)
  }, 120_000)
})

const SESSION_SECRET = "a-session-secret-of-at-least-32-characters"
const CSRF_SECRET = "a-different-csrf-secret-of-32-or-more-characters"

describe("todo", () => {
  const saved = { session: process.env.TODO_SESSION_SECRET, csrf: process.env.TODO_CSRF_SECRET }
  beforeAll(() => {
    process.env.TODO_SESSION_SECRET = SESSION_SECRET
    process.env.TODO_CSRF_SECRET = CSRF_SECRET
  })
  afterAll(() => {
    if (saved.session === undefined) delete process.env.TODO_SESSION_SECRET
    else process.env.TODO_SESSION_SECRET = saved.session
    if (saved.csrf === undefined) delete process.env.TODO_CSRF_SECRET
    else process.env.TODO_CSRF_SECRET = saved.csrf
  })

  test("keeps a separate list per visitor and guards the mutating routes with CSRF", async () => {
    const data = await mkdtemp(join(tmpdir(), "hamur-todo-data-"))
    roots.push(data)
    const app = await buildExample("todo", { storage: { todos: fs({ base: data }) } })

    const first = await app.fetch("/")
    expect(first.headers.get("cache-control")).toBe("private, no-store")
    expect(await first.clone().text()).toContain('<html lang="en"')
    expect(first.headers.getSetCookie().find((line) => line.startsWith("__Host-hamur-session="))).toMatch(/;\s*Secure/i)

    const visit = async () => {
      const page = await app.fetch("/")
      expect(page.status).toBe(200)
      const cookie = page.headers
        .getSetCookie()
        .map((line) => line.split(";")[0]!)
        .join("; ")
      const html = await page.text()
      const token = html.match(/"csrf":"([^"]+)"/)![1]!
      return { cookie, token, html }
    }
    const call = (who: { cookie: string; token?: string }, method: string, path: string, body?: unknown) =>
      app.fetch(path, {
        method,
        headers: {
          cookie: who.cookie,
          ...(who.token ? { "x-csrf-token": who.token } : {}),
          ...(body ? { "content-type": "application/json" } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      })

    const ada = await visit()
    expect(ada.html).toContain("<title>Todos</title>")

    expect((await call({ cookie: ada.cookie }, "POST", "/api/todos", { title: "no token" })).status).toBe(403)

    const created = await call(ada, "POST", "/api/todos", { title: "Write the docs" })
    expect(created.status).toBe(201)
    const todo = (await created.json()) as { id: string; title: string; done: boolean }
    expect(todo).toMatchObject({ title: "Write the docs", done: false })

    expect((await call(ada, "POST", "/api/todos", { title: "  " })).status).toBe(400)

    const listed = (await (await call(ada, "GET", "/api/todos")).json()) as { id: string }[]
    expect(listed.map((item) => item.id)).toEqual([todo.id])
    expect((await visit()).html).not.toContain("Write the docs")
    expect(await (await app.fetch("/", { headers: { cookie: ada.cookie } })).text()).toContain("Write the docs")

    const toggled = await call(ada, "PATCH", `/api/todos/${todo.id}`)
    expect(await toggled.json()).toMatchObject({ id: todo.id, done: true })

    const grace = await visit()
    expect((await call(grace, "PATCH", `/api/todos/${todo.id}`)).status).toBe(404)
    expect((await call(grace, "DELETE", `/api/todos/${todo.id}`)).status).toBe(200)
    expect(await (await call(ada, "GET", "/api/todos")).json()).toHaveLength(1)

    expect((await call(ada, "DELETE", `/api/todos/${todo.id}`)).status).toBe(200)
    expect(await (await call(ada, "GET", "/api/todos")).json()).toEqual([])
    expect((await call(ada, "DELETE", "/api/todos/not-an-id")).status).toBe(404)
  })

  test("refuses to start without two different secrets of at least 32 characters", async () => {
    const data = await mkdtemp(join(tmpdir(), "hamur-todo-data-"))
    roots.push(data)
    const app = await buildExample("todo", { storage: { todos: fs({ base: data }) } })
    const message = "Set TODO_SESSION_SECRET and TODO_CSRF_SECRET to two different values of at least 32 characters"

    const start = async (session: string | undefined, csrf: string | undefined) => {
      const env: Record<string, string | undefined> = {
        ...process.env,
        TODO_SESSION_SECRET: session,
        TODO_CSRF_SECRET: csrf,
      }
      for (const key of Object.keys(env)) if (env[key] === undefined) delete env[key]
      const child = Bun.spawn(["bun", join(app.root, ".output/server/index.mjs")], {
        cwd: app.root,
        env: { ...env, PORT: "0", HOST: "127.0.0.1" } as Record<string, string>,
        stdout: "pipe",
        stderr: "pipe",
      })
      const timer = setTimeout(() => child.kill(), 10_000)
      const [code, err] = await Promise.all([child.exited, new Response(child.stderr).text()])
      clearTimeout(timer)
      return { code, err }
    }

    for (const [session, csrf] of [
      [undefined, undefined],
      [SESSION_SECRET, undefined],
      [undefined, CSRF_SECRET],
      ["x".repeat(31), CSRF_SECRET],
      [SESSION_SECRET, "y".repeat(31)],
      [SESSION_SECRET, SESSION_SECRET],
    ] as const) {
      const { code, err } = await start(session, csrf)
      expect(code).not.toBe(0)
      expect(err).toContain(message)
    }
  })
})

describe("todo-db", () => {
  test("applies its migration and seeds the table at start, and keeps the list in SQLite", async () => {
    const app = await buildExample("todo-db")
    const served = await serveOutput(app.root, "bun")
    try {
      const call = (path: string, method = "GET", body?: unknown) =>
        fetch(`${served.origin}${path}`, {
          method,
          headers: body ? { "content-type": "application/json" } : undefined,
          body: body ? JSON.stringify(body) : undefined,
        })

      const seeded = (await (await call("/api/todos")).json()) as { id: number; title: string; done: boolean }[]
      expect(seeded.map((todo) => todo.title)).toEqual(["Read the docs", "Run a migration", "Ship it"])
      expect(await Bun.file(join(app.root, ".data/todos.sqlite")).exists()).toBe(true)

      const created = await call("/api/todos", "POST", { title: "'); DROP TABLE todos; --" })
      expect(created.status).toBe(201)
      const todo = (await created.json()) as { id: number; title: string }
      expect(todo.title).toBe("'); DROP TABLE todos; --")

      expect(((await (await call(`/api/todos/${todo.id}`, "PATCH")).json()) as { done: boolean }).done).toBe(true)
      expect((await call("/api/todos/9999", "PATCH")).status).toBe(404)
      expect((await call("/api/todos", "POST", { title: "  " })).status).toBe(400)
      expect((await call(`/api/todos/${todo.id}`, "DELETE")).status).toBe(200)
      expect(await (await call("/api/todos")).json()).toHaveLength(3)
      expect(await (await fetch(`${served.origin}/`)).text()).toContain("Read the docs")
    } finally {
      await served.stop()
    }
  }, 60_000)
})

describe("polar", () => {
  test("sells the plan and the handbook on the fake, as its own test says", async () => {
    const root = await copyExample("polar")
    const env: Record<string, string | undefined> = { ...process.env, NO_COLOR: "1" }
    for (const name of ["VITEST", "HAMUR_TEST_ROOT", "HAMUR_TEST_TARGET"]) delete env[name]
    const child = Bun.spawn([process.execPath, "test"], { cwd: root, env, stdout: "pipe", stderr: "pipe" })
    const [stdout, stderr, code] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ])
    expect({ code, output: stdout + stderr }).toEqual({ code: 0, output: expect.stringContaining("1 pass") })
  }, 60_000)
})

describe("auth", () => {
  const env = {
    HAMUR_KEY: Buffer.from(new Uint8Array(32).fill(3)).toString("base64url"),
    GITHUB_CLIENT_ID: "client-id",
    GITHUB_CLIENT_SECRET: "client-secret",
  }
  const saved = Object.fromEntries(Object.keys(env).map((key) => [key, process.env[key]]))
  const html = { accept: "text/html" }
  const json = { "content-type": "application/json" }
  const jar = (...responses: Response[]) =>
    responses.flatMap((response) => response.headers.getSetCookie().map((line) => line.split(";")[0]!)).join("; ")
  const text = async (response: Response) => (await response.text()).replace(/<!--.*?-->/g, "")
  let app: Example

  beforeAll(async () => {
    Object.assign(process.env, env)
    app = await buildExample("auth", { storage: { session: memory() } })
  }, 120_000)
  afterAll(() => {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  })

  const login = (email: string, password: string) =>
    app.fetch("/auth/login", { method: "POST", headers: json, body: JSON.stringify({ email, password }) })

  test("a password login opens the account page and the data behind requireUser, and the sixth attempt is limited, however the email is spelled", async () => {
    const home = await app.fetch("/", { headers: html })
    expect(home.status).toBe(200)
    expect(await text(home)).toContain("Logged out")

    const account = await app.fetch("/account", { headers: html })
    expect([account.status, account.headers.get("location")]).toEqual([302, "/login?redirect=%2Faccount"])
    expect((await app.fetch("/api/profile")).status).toBe(401)

    const wrong = await login("ada@example.com", "not-the-password")
    expect(wrong.status).toBe(401)
    expect(wrong.headers.getSetCookie()).toEqual([])

    const right = await login("ada@example.com", "analytical-engine")
    expect(right.status).toBe(200)
    const cookie = jar(right)
    expect(cookie).toStartWith("__Host-hamur-auth=")

    const page = await app.fetch("/account", { headers: { ...html, cookie } })
    expect(page.status).toBe(200)
    expect(await text(page)).toContain("Signed in as ada")
    expect(await (await app.fetch("/api/profile", { headers: { cookie } })).json()).toEqual({
      id: "ada",
      name: "ada",
      email: "ada@example.com",
    })
    const guest = await app.fetch("/login", { headers: { ...html, cookie } })
    expect([guest.status, guest.headers.get("location")]).toEqual([302, "/"])

    const intoWindow = Date.now() % 60_000
    // rateLimit's 60 s window is aligned to the clock; six attempts that straddle a boundary would start a fresh count.
    if (intoWindow > 50_000) await Bun.sleep(60_000 - intoWindow + 100)
    for (let attempt = 0; attempt < 5; attempt++)
      expect((await login("grace@example.com" + " ".repeat(attempt), "guess")).status).toBe(401)
    expect((await login(" Grace@example.com", "guess")).status).toBe(429)
  }, 60_000)

  test("GitHub signs a visitor in against a stub provider, and a redirect to another site lands on /", async () => {
    const stub = providerStub((seen) => {
      if (seen.host === "github.com" && seen.path.startsWith("/login/oauth/access_token"))
        return Response.json({ access_token: "gho_token", token_type: "bearer" })
      if (seen.host === "api.github.com" && seen.path === "/user") return Response.json({ id: 42, login: "octocat" })
      return new Response("unexpected", { status: 500 })
    })
    try {
      const signIn = async (redirect: string) => {
        const start = await app.fetch(`/auth/github?redirect=${encodeURIComponent(redirect)}`)
        expect(start.status).toBe(302)
        const authorize = new URL(start.headers.get("location")!)
        expect(authorize.origin + authorize.pathname).toBe("https://github.com/login/oauth/authorize")
        expect(authorize.searchParams.get("client_id")).toBe("client-id")
        const callback = await app.fetch(`/auth/github?code=abc&state=${authorize.searchParams.get("state")}`, {
          headers: { cookie: jar(start) },
        })
        expect(callback.status).toBe(302)
        return { callback, cookie: jar(callback) }
      }

      const { callback, cookie } = await signIn("/account")
      expect(callback.headers.get("location")).toBe("/account")
      expect(await (await app.fetch("/api/profile", { headers: { cookie } })).json()).toMatchObject({ name: "octocat" })
      expect(stub.seen.map((entry) => entry.host)).toEqual(["github.com", "api.github.com"])
      expect(stub.seen[0]!.body).toContain("code=abc")

      for (const target of ["https://evil.example/", "//evil.example", "/\\evil.example"])
        expect((await signIn(target)).callback.headers.get("location")).toBe("/")
    } finally {
      await stub.stop()
    }
  }, 60_000)

  test("the passkey page renders and the register handler ties an existing name to the signed-in user", async () => {
    const page = await app.fetch("/passkey", { headers: html })
    expect(page.status).toBe(200)
    expect(await text(page)).toContain("<h1>Passkeys</h1>")

    const options = (userName: string) =>
      app.fetch("/auth/passkey/register", {
        method: "POST",
        headers: json,
        body: JSON.stringify({ step: "options", user: { userName } }),
      })
    const fresh = await options("linus")
    expect(fresh.status).toBe(200)
    expect(await fresh.json()).toMatchObject({ rp: { id: "localhost" }, user: { name: "linus" }, attestation: "none" })
    expect((await options("ada")).status).toBe(401)
  })

  test("a registered name is escaped on the account page, a cross-origin form post is refused, and logging out ends the session on the server", async () => {
    const name = "<script>alert(1)</script>"
    const account = { name, email: "script@example.com", password: "a-long-password" }
    const register = (body: unknown) =>
      app.fetch("/auth/register", { method: "POST", headers: json, body: JSON.stringify(body) })
    expect((await register({ ...account, password: "short" })).status).toBe(400)
    expect((await register(account)).status).toBe(200)
    expect((await register({ ...account, name: "someone else" })).status).toBe(409)

    const wrong = await login(account.email, "not-the-password")
    expect(wrong.status).toBe(401)
    expect(wrong.headers.getSetCookie()).toEqual([])
    const cookie = jar(await login(account.email, account.password))
    const page = await text(await app.fetch("/account", { headers: { ...html, cookie } }))
    expect(page).toContain("Signed in as &lt;script&gt;alert(1)&lt;/script&gt;")
    expect(page).not.toContain(name)

    const form = "email=ada%40example.com&password=analytical-engine"
    for (const headers of [
      { origin: "https://evil.example" },
      { origin: "https://evil.example", "sec-fetch-site": "cross-site" },
      { "sec-fetch-site": "cross-site" },
    ] as Record<string, string>[]) {
      const posted = await app.fetch("/auth/login", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", ...headers },
        body: form,
      })
      expect(posted.status).toBe(403)
      expect(posted.headers.getSetCookie()).toEqual([])
    }
    const foreignLogout = await app.fetch("/_hamur/auth/session", {
      method: "DELETE",
      headers: { cookie, origin: "https://evil.example", "sec-fetch-site": "cross-site" },
    })
    expect(foreignLogout.status).toBe(403)
    expect((await app.fetch("/api/profile", { headers: { cookie } })).status).toBe(200)

    const logout = await app.fetch("/_hamur/auth/session", {
      method: "DELETE",
      headers: { cookie, "sec-fetch-site": "same-origin" },
    })
    expect(logout.status).toBe(204)
    expect(logout.headers.getSetCookie().join("\n")).toMatch(/__Host-hamur-auth=;[^\n]*Max-Age=0/i)
    expect((await app.fetch("/api/profile", { headers: { cookie } })).status).toBe(401)
    const after = await app.fetch("/account", { headers: { ...html, cookie } })
    expect([after.status, after.headers.get("location")]).toEqual([302, "/login?redirect=%2Faccount"])
    expect(await (await app.fetch("/_hamur/auth/session", { headers: { cookie } })).json()).toEqual({})
  })
})

describe("multi-tenant", () => {
  test("serves two hosts with different content from one build, and the base site to any other host", async () => {
    const app = await buildExample("recipes/multi-tenant")
    const page = async (path: string) => {
      const response = await app.fetch(path, { headers: { accept: "text/html" } })
      expect(response.status, path).toBe(200)
      return (await response.text()).replace(/<!--[\s\S]*?-->/g, "")
    }

    const acme = await page("//acme.test/")
    expect(acme).toContain("<h1>Acme</h1>")
    expect(acme).toContain("Host acme.test, canonical https://acme.test")
    expect(acme).not.toContain("Globex")

    const globex = await page("//globex.test/")
    expect(globex).toContain("<h1>Globex</h1>")
    expect(globex).toContain("Host globex.test, canonical https://globex.test")
    expect(globex).not.toContain("Acme")

    expect(await page("//www.acme.test/about")).toContain("About Acme (www.acme.test)")
    expect(await page("//globex.test/about")).toContain("About Globex (globex.test)")
    expect(await page("//other.test/")).toContain("<h1>Example</h1>")
  }, 120_000)
})

describe("multi-zones", () => {
  const saved = { password: process.env.SESSION_PASSWORD, docs: process.env.DOCS_ORIGIN }
  const password = "a-session-secret-of-at-least-32-characters"
  beforeAll(() => {
    process.env.SESSION_PASSWORD = password
  })
  afterAll(() => {
    for (const [name, value] of [
      ["SESSION_PASSWORD", saved.password],
      ["DOCS_ORIGIN", saved.docs],
    ] as const) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  })

  test("the front app proxies /docs/ to the docs app, assets and session cookie included", async () => {
    const docs = await buildExample("recipes/multi-zones/docs")
    const served = await serveOutput(docs.root, "bun", { SESSION_PASSWORD: password })
    try {
      process.env.DOCS_ORIGIN = served.origin
      const front = await buildExample("recipes/multi-zones/front")
      const page = async (path: string) => {
        const response = await front.fetch(path, { headers: { accept: "text/html" } })
        expect(response.status, path).toBe(200)
        return (await response.text()).replace(/<!--[\s\S]*?-->/g, "")
      }

      const home = await page("/")
      expect(home).toContain("<h1>Front zone</h1>")
      expect(home).toContain('<a href="/docs/" data-hamur-prefetch="false" rel="external">Docs</a>')
      expect(home).toContain("/_front/")
      expect(home).not.toContain("/_docs/")

      const docsHome = await page("/docs/")
      expect(docsHome).toContain("<h1>Docs zone</h1>")
      expect(docsHome).toContain('href="/docs/guide"')
      expect(docsHome).toContain("/docs/_docs/")
      expect(await page("/docs/guide")).toContain("<h1>Docs guide</h1>")

      const login = await front.fetch("/api/login", { method: "POST" })
      expect(login.status).toBe(200)
      const cookie = login.headers
        .getSetCookie()
        .map((line) => line.split(";")[0]!)
        .join("; ")
      expect(await (await front.fetch("/docs/api/whoami", { headers: { cookie } })).json()).toEqual({ user: "ada" })
      expect(await (await front.fetch("/docs/api/whoami")).json()).toEqual({ user: null })
    } finally {
      await served.stop()
    }
  }, 180_000)
})

describe("monorepo", () => {
  test("two apps share a package layer; admin adds a local layer and overrides the layer's seo option", async () => {
    const root = await mkdtemp(join(tmpdir(), "hamur-example-monorepo-"))
    roots.push(root)
    await cp(join(EXAMPLES, "monorepo"), root, {
      recursive: true,
      filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur|\.data)$/.test(source),
    })
    await linkPackages(root)
    await mkdir(join(root, "node_modules/@acme"), { recursive: true })
    await link(join(root, "packages/base"), join(root, "node_modules/@acme/base"))
    const serve = async (name: string) => {
      const dir = join(root, "apps", name)
      await build(await createContext({ rootDir: dir }))
      const mod = (await import(join(dir, ".output/server/index.mjs"))) as {
        default: { fetch(request: Request): Promise<Response> }
      }
      return async (path: string) => {
        const response = await mod.default.fetch(
          new Request(new URL(path, "http://localhost"), { headers: { accept: "text/html" } }),
        )
        expect(response.status, `${name} ${path}`).toBe(200)
        return response
      }
    }
    const web = await serve("web")
    const admin = await serve("admin")
    const page = async (app: typeof web, path: string) =>
      (await (await app(path)).text()).replace(/<!--[\s\S]*?-->/g, "")

    const home = await page(web, "/")
    expect(home).toContain('<div class="base-layout">')
    expect(home).toContain(
      '<section class="acme-card"><h2>Shared</h2><p>This card comes from the base layer.</p></section>',
    )
    expect(home).not.toContain("theme-layout")

    const dashboard = await page(admin, "/")
    expect(dashboard).toContain('<div class="theme-layout">')
    expect(dashboard).not.toContain("base-layout")
    expect(dashboard).toContain('<section class="acme-card"><h2>Users</h2>')
    expect(await page(admin, "/users")).toContain("<h1>Users</h1>")
    expect(await page(web, "/about")).toContain("<h1>About Acme</h1>")

    for (const app of [web, admin]) expect(await (await app("/api/health")).json()).toEqual({ status: "ok" })

    expect(await (await web("/robots.txt")).text()).toBe("User-agent: *\nDisallow: /drafts/\n")
    expect(await (await admin("/robots.txt")).text()).toBe("User-agent: *\nDisallow: /\n")
  }, 180_000)
})

describe("graphql", () => {
  test("answers a query, refuses what the cost limit, introspection or a missing header forbids, and escapes titles on the page", async () => {
    const app = await buildExample("graphql")
    const send = (body: unknown, headers: Record<string, string> = {}) =>
      app.fetch("/api/graphql", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/graphql-response+json", ...headers },
        body: JSON.stringify(body),
      })

    const answer = await send({ query: "{ posts(first: 1) { title author { name } } }" })
    expect(answer.status).toBe(200)
    expect(await answer.json()).toEqual({ data: { posts: [{ title: "Hello GraphQL", author: { name: "Ada" } }] } })

    const costly = await send({ query: "{ posts(first: 1000) { id author { name } } }" })
    expect(costly.status).toBe(422)
    expect(((await costly.json()) as { errors: { extensions: { code: string } }[] }).errors[0]!.extensions.code).toBe(
      "COST_LIMIT",
    )

    const introspection = await send({ query: "{ __schema { types { name } } }" })
    expect(introspection.status).toBe(422)
    const refused = (await introspection.json()) as { data?: unknown; errors: { extensions: { code: string } }[] }
    expect(refused.data).toBeUndefined()
    expect(refused.errors[0]!.extensions.code).toBe("INTROSPECTION_DISABLED")

    const rename = (headers?: Record<string, string>) =>
      send({ query: 'mutation { renamePost(id: "2", title: "<script>alert(1)</script>") { title } }' }, headers)
    const anonymous = (await (await rename()).json()) as { data: null; errors: { message: string }[] }
    expect(anonymous.errors[0]!.message).toBe("Sign in first")

    const viaGet = await app.fetch(
      "/api/graphql?query=" + encodeURIComponent('mutation { renamePost(id: "2", title: "x") { title } }'),
    )
    expect(viaGet.status).toBe(405)

    expect((await rename({ authorization: "Bearer token" })).status).toBe(200)
    const html = await (await app.fetch("/", { headers: { accept: "text/html" } })).text()
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt; by Grace")
    expect(html).not.toContain("<script>alert(1)")
  }, 120_000)
})

describe("websocket-chat", () => {
  test("delivers a message to the other peer of the room, and refuses a bad room, a foreign origin and an invalid frame", async () => {
    const app = await buildExample("websocket-chat")
    const served = await serveOutput(app.root, "bun")
    const sockets: WebSocket[] = []
    const open = (path: string, init?: object) =>
      new Promise<WebSocket>((resolve, reject) => {
        const socket = new WebSocket(`${served.origin.replace("http", "ws")}${path}`, init as never)
        sockets.push(socket)
        socket.addEventListener("open", () => resolve(socket), { once: true })
        socket.addEventListener("error", () => reject(new Error(`${path} was refused`)), { once: true })
      })
    const next = (socket: WebSocket) =>
      new Promise<unknown>((resolve) =>
        socket.addEventListener("message", (event) => resolve(JSON.parse(String(event.data))), { once: true }),
      )
    try {
      const ada = await open("/api/chat/team")
      const grace = await open("/api/chat/team")
      const other = await open("/api/chat/other")
      const received = next(grace)
      const stray = next(other)
      const message = { name: "Ada", text: "<script>alert(1)</script>" }
      ada.send(JSON.stringify(message))
      expect(await received).toEqual(message)
      expect(await Promise.race([stray, Bun.sleep(200).then(() => "nothing")])).toBe("nothing")

      const invalid = next(ada)
      ada.send(JSON.stringify({ name: "Ada", text: "" }))
      expect(((await invalid) as { error: string }).error).toBeString()
      expect(ada.readyState).toBe(WebSocket.OPEN)

      await expect(open("/api/chat/Bad_Room")).rejects.toThrow("was refused")
      await expect(open("/api/chat/team", { headers: { origin: "https://evil.example" } })).rejects.toThrow(
        "was refused",
      )

      const html = await (await fetch(`${served.origin}/?room=team`, { headers: { accept: "text/html" } })).text()
      expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;")
      expect(html).not.toContain("<script>alert(1)")
      expect((await fetch(`${served.origin}/?room=Bad_Room`, { headers: { accept: "text/html" } })).status).toBe(400)
    } finally {
      for (const socket of sockets) socket.close()
      await served.stop()
    }
  }, 120_000)
})

describe("i18n", () => {
  test("renders each locale in its own language, refuses a locale that is not configured and escapes a message", async () => {
    const app = await buildExample("i18n")
    const page = async (path: string) => {
      const response = await app.fetch(path, { headers: { accept: "text/html" } })
      expect(response.status, path).toBe(200)
      return (await response.text()).replace(/<!--[\s\S]*?-->/g, "")
    }

    const en = await page("/")
    expect(en).toContain("<h1>Hello</h1>")
    expect(en).toMatch(/<html[^>]*lang="en"/)

    const fr = await page("/fr/")
    expect(fr).toContain("<h1>Bonjour</h1>")
    expect(fr).toMatch(/<html[^>]*lang="fr"/)
    expect(fr).not.toContain("Hello")
    expect(await page("/de/")).toContain("<h1>Hallo</h1>")

    expect(fr).toContain("1 &lt; 2 et 3 &gt; 2")
    expect(fr).toContain("Tom &amp; Jerry")
    expect(fr).not.toContain("1 < 2")

    expect((await app.fetch("/es/", { headers: { accept: "text/html" } })).status).toBe(404)
  }, 120_000)
})

describe("observability", () => {
  interface Received {
    path: string
    body: any
  }

  async function withEnv<T>(endpoint: string, run: () => Promise<T>): Promise<T> {
    const before = process.env.OTEL_EXPORTER_OTLP_ENDPOINT
    process.env.OTEL_EXPORTER_OTLP_ENDPOINT = endpoint
    try {
      return await run()
    } finally {
      if (before === undefined) delete process.env.OTEL_EXPORTER_OTLP_ENDPOINT
      else process.env.OTEL_EXPORTER_OTLP_ENDPOINT = before
    }
  }

  const attribute = (attributes: { key: string; value: Record<string, unknown> }[], key: string) => {
    const value = attributes.find((item) => item.key === key)?.value
    return value === undefined ? undefined : String(Object.values(value)[0])
  }

  test("sends the span of a route and its log records to the collector, and escapes the route parameter", async () => {
    const received: Received[] = []
    const collector = Bun.serve({
      port: 0,
      async fetch(request) {
        received.push({ path: new URL(request.url).pathname, body: await request.json() })
        return Response.json({})
      },
    })
    try {
      const app = await buildExample("observability")
      await withEnv(`http://localhost:${collector.port}`, async () => {
        const page = await app.fetch("/hello/%3Cscript%3Ealert(1)%3C%2Fscript%3E", { headers: { accept: "text/html" } })
        expect(page.status).toBe(200)
        const html = await page.text()
        expect(html).toContain("Hello &lt;script&gt;alert(1)&lt;/script&gt;")
        expect(html).not.toContain("<script>alert(1)")

        const work = await app.fetch("/api/work")
        expect(await work.json()).toEqual({ total: 6 })

        const deadline = Date.now() + 15_000
        const spans = () =>
          received
            .filter((item) => item.path === "/v1/traces")
            .flatMap((item) =>
              item.body.resourceSpans.flatMap((resource: any) =>
                resource.scopeSpans.flatMap((scope: any) => scope.spans),
              ),
            )
        while (
          Date.now() < deadline &&
          !(
            spans().some((span: any) => span.name === "GET /hello/:name") &&
            spans().some((span: any) => span.name === "sum items") &&
            received.some((item) => item.path === "/v1/logs")
          )
        )
          await Bun.sleep(100)

        const request = spans().find((span: any) => span.name === "GET /hello/:name")
        expect(request).toBeDefined()
        expect(attribute(request.attributes, "http.request.method")).toBe("GET")
        expect(attribute(request.attributes, "http.route")).toBe("/hello/:name")
        expect(attribute(request.attributes, "http.response.status_code")).toBe("200")

        const own = spans().find((span: any) => span.name === "sum items")
        expect(attribute(own.attributes, "app.items")).toBe("3")
        const parent = spans().find((span: any) => span.name === "GET /api/work")
        expect(own.traceId).toBe(parent.traceId)
        expect(own.parentSpanId).toBeTruthy()

        const resource = received.find((item) => item.path === "/v1/traces")!.body.resourceSpans[0].resource.attributes
        expect(attribute(resource, "service.name")).toBe("observability")

        const records = received
          .filter((item) => item.path === "/v1/logs")
          .flatMap((item) =>
            item.body.resourceLogs.flatMap((resource: any) =>
              resource.scopeLogs.flatMap((scope: any) => scope.logRecords),
            ),
          )
        expect(records.some((record: any) => record.body.stringValue === "work started")).toBe(true)
      })
    } finally {
      await collector.stop(true)
    }
  }, 60_000)

  test("answers 200 when the collector is down", async () => {
    const gone = Bun.serve({ port: 0, fetch: () => new Response() })
    const endpoint = `http://localhost:${gone.port}`
    await gone.stop(true)
    const app = await buildExample("observability")
    await withEnv(endpoint, async () => {
      for (const path of ["/", "/hello/Ada", "/api/work"]) expect((await app.fetch(path)).status, path).toBe(200)
    })
  }, 60_000)
})

describe("fumadocs", () => {
  test("builds with fumadocs-mdx as published, renders the MDX body of a docs page and answers the search", async () => {
    const cwd = process.cwd()
    try {
      const app = await buildExample("fumadocs", {}, true)
      const page = await app.fetch("/docs", { headers: { accept: "text/html" } })
      const html = await page.text()
      expect(page.status, html.slice(0, 600)).toBe(200)
      expect(html).toContain("Hello World")
      expect(html).toContain("Fumadocs is the docs framework that also works on Hamur!")

      const missing = await app.fetch("/docs/nobody", { headers: { accept: "text/html" } })
      expect(missing.status).toBe(404)

      const search = await app.fetch("/api/search?query=hello")
      expect(search.status).toBe(200)
      expect(Array.isArray(await search.json())).toBe(true)
    } finally {
      process.chdir(cwd)
    }
  }, 180_000)
})
