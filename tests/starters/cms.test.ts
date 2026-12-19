import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { cp, mkdtemp, readdir } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { build } from "../../packages/hamur/src/build/build.ts"
import { createContext } from "../../packages/hamur/src/build/context.ts"
import { configureAppKey } from "../../packages/hamur/src/server/crypto/app-key.ts"
import { derivedCode } from "../../packages/hamur/src/server/crypto/derived-code.ts"
import { resourceName } from "../../packages/hamur/src/shared/platform-name.ts"
import { linkPackages, serveOutput, type ServedOutput } from "../utils/app.ts"
import { adminBuilt } from "../utils/cms-admin.ts"
import { trackDirectory } from "../utils/processes.ts"
import { removeDirectory } from "../utils/remove.ts"
import { runWrangler, serveWrangler, WRANGLER } from "../utils/wrangler.ts"

const STARTER = join(import.meta.dir, "../../packages/starters/cms/html")
const HAMUR = join(import.meta.dir, "../../packages/hamur/bin/hamur.ts")
const TIMEOUT = 240_000
const KEY = Buffer.from(new Uint8Array(32).fill(5)).toString("base64url")
/** A folder name that is no name of a Worker, a database or a bucket. */
const NAME = "my_site.example.com"
const RESOURCE = resourceName(NAME)
const silent = { dev: false, warn: () => {} }

type Runtime = "bun" | "cloudflare"
type Server = Pick<ServedOutput, "origin" | "output" | "stop">
const RUNTIMES: Runtime[] = ["bun"]
if (WRANGLER) RUNTIMES.push("cloudflare")
else if (process.env.HAMUR_TEST_WRANGLER_REQUIRED === "1")
  throw new Error("HAMUR_TEST_WRANGLER is not set, and HAMUR_TEST_WRANGLER_REQUIRED=1 requires it")

/** The starter as `hamur init` writes it, with `change` made to its files, built and with its tables. */
async function starter(
  runtime: Runtime,
  files: Record<string, string>,
  change: Array<[file: string, old: string, next: string]>,
): Promise<string> {
  const root = trackDirectory(await mkdtemp(join(tmpdir(), "hamur-starter-cms-")))
  await cp(STARTER, root, {
    recursive: true,
    filter: (path) => !/[\\/](node_modules|\.hamur|\.output|\.data)$/.test(path),
  })
  for (const entry of await readdir(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const path = join(entry.parentPath, entry.name)
    const text = await Bun.file(path).text()
    const named = text.replaceAll("{{name}}", NAME).replaceAll("{{name:resource}}", RESOURCE)
    if (named !== text) await Bun.write(path, named)
  }
  for (const [file, text] of Object.entries(files)) await Bun.write(join(root, file), text)
  for (const [file, old, next] of change) {
    const text = await Bun.file(join(root, file)).text()
    if (!text.includes(old)) throw new Error(file + " of the starter does not hold " + JSON.stringify(old))
    await Bun.write(
      join(root, file),
      text.replace(old, () => next),
    )
  }
  await linkPackages(root)
  await build(await createContext({ rootDir: root, overrides: { preset: runtime } }))
  if (runtime === "cloudflare")
    await runWrangler(root, ["d1", "migrations", "apply", RESOURCE, "--local", "--config", ".output/wrangler.json"])
  else {
    const child = Bun.spawn([process.execPath, HAMUR, "db", "migrate", "--prod"], {
      cwd: root,
      env: { ...process.env, HAMUR_KEY: KEY },
      stdout: "pipe",
      stderr: "pipe",
    })
    const [out, err, code] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ])
    if (code !== 0) throw new Error("hamur db migrate exited with " + code + ":\n" + out + err)
  }
  return root
}

async function serve(
  root: string,
  runtime: Runtime,
  env: Record<string, string> = {},
  scheme: "http" | "https" = "http",
): Promise<Server> {
  const vars = { HAMUR_KEY: KEY, ...env }
  if (runtime === "bun") return serveOutput(root, "bun", vars)
  const text = Object.entries(vars).map(([name, value]) => name + "=" + value + "\n")
  for (const file of [".output/.dev.vars", ".dev.vars"]) await Bun.write(join(root, file), text.join(""))
  return serveWrangler(root, runtime, { upstreamProtocol: scheme })
}

async function setupCode(): Promise<string> {
  configureAppKey(KEY, silent)
  try {
    return await derivedCode("hamur-cms-setup")
  } finally {
    configureAppKey(undefined, silent)
  }
}

/** A browser on one host of the server, with its cookies; without a `host` the server's own address. */
class Browser {
  private readonly cookies = new Map<string, string>()

  constructor(
    private readonly server: () => Server,
    private readonly host?: string,
  ) {}

  async ask(
    path: string,
    { json, ...init }: { method?: string; json?: unknown; referer?: string; from?: string } = {},
  ) {
    const { origin } = this.server()
    const url = new URL(path, origin)
    const headers: Record<string, string> = {
      ...(this.host === undefined ? {} : { host: this.host }),
      ...(this.cookies.size ? { cookie: [...this.cookies].map((pair) => pair.join("=")).join("; ") } : {}),
      ...(init.referer === undefined ? {} : { referer: init.referer }),
      ...(init.from === undefined ? {} : { "x-forwarded-for": init.from }),
      ...(json === undefined
        ? { accept: "text/html" }
        : { "content-type": "application/json", origin: this.host === undefined ? origin : "https://" + this.host }),
    }
    const response = await fetch(origin + url.pathname + url.search, {
      method: init.method ?? (json === undefined ? "GET" : "POST"),
      redirect: "manual",
      headers,
      ...(json === undefined ? {} : { body: JSON.stringify(json) }),
    })
    for (const cookie of response.headers.getSetCookie()) {
      const [, name, value] = /^([^=]+)=([^;]*)/.exec(cookie)!
      if (/;\s*max-age=0/i.test(cookie)) this.cookies.delete(name!)
      else this.cookies.set(name!, value!)
    }
    const text = await response.text()
    if (response.status === 500)
      throw new Error(
        `${init.method ?? "GET"} ${path} answered 500; the server wrote:\n${this.server().output().slice(-8000)}`,
      )
    return { status: response.status, headers: response.headers, text }
  }

  /** A call of the admin's API that must answer `status`. */
  async api(method: string, path: string, json: unknown, status = 200): Promise<Record<string, any>> {
    const answer = await this.ask("/admin/api/" + path, { method, ...(method === "GET" ? {} : { json }) })
    expect([method, path, answer.status, answer.status === status ? "" : answer.text]).toEqual([
      method,
      path,
      status,
      "",
    ])
    return JSON.parse(answer.text) as Record<string, any>
  }

  async publish(collection: string, entry: { id: string; path: string; data: object; body: unknown }): Promise<void> {
    const { version } = await this.api("POST", "c/" + collection, entry, 201)
    await this.api("POST", "c/" + collection + "/" + entry.id + "/publish", { version })
  }
}

const account = (name: string) => ({ name, email: name.toLowerCase() + "@example.com", password: "a long password" })
const markdown = (text: string) => ["root", {}, ["p", {}, text]]

beforeAll(adminBuilt, TIMEOUT)

for (const runtime of RUNTIMES) {
  describe(runtime, () => {
    describe("the starter as it is written, with a docs page from a file", () => {
      let root: string
      let server: Server
      /** A second process on the same folder; on Cloudflare the Worker itself, since two local ones cannot share a D1 file. */
      let other: Server
      const editor = new Browser(() => server)
      const visitor = new Browser(() => other)

      beforeAll(async () => {
        root = await starter(
          runtime,
          {
            "content/docs/guide.md": "---\ntitle: Guide\n---\n\nFrom the file.\n",
            "app/pages/docs/[slug].ts": (await Bun.file(join(STARTER, "app/pages/posts/[slug].ts")).text()).replace(
              'useContentPage("posts")',
              () => 'useContentPage("docs")',
            ),
          },
          [
            [
              "content.config.ts",
              "    posts: defineCollection({",
              '    docs: defineCollection({ type: "page", source: "docs/*.md", store: "db", schema: std.object({ title, description }) }),\n    posts: defineCollection({',
            ],
            [
              "hamur.config.ts",
              '  framework: "html",',
              '  framework: "html",\n  server: { cache: { statusHeader: true }, requestIP: { xForwardedFor: true } },',
            ],
          ],
        )
        server = await serve(root, runtime)
        other = runtime === "bun" ? await serve(root, runtime) : server
      }, TIMEOUT)

      afterAll(async () => {
        await server?.stop()
        if (other !== server) await other?.stop()
        if (root) await removeDirectory(root)
      })

      test("a new site answers before it is set up, and its admin asks for a sign-in", async () => {
        expect((await visitor.ask("/")).status).toBe(200)
        expect((await visitor.ask("/admin")).headers.get("location")).toBe("/admin/sign-in?redirect=%2Fadmin")
        expect((await visitor.ask("/admin/sign-in?redirect=%2Fadmin")).headers.get("location")).toBe(
          "/login?redirect=%2Fadmin",
        )
        expect((await visitor.ask("/login?redirect=%2Fadmin")).text).toContain('href="/signup?redirect=%2Fadmin"')
      })

      test("an account alone opens nothing: the settings save once the wizard has made its user the admin", async () => {
        expect((await editor.ask("/auth/signup", { json: account("Ada") })).status).toBe(200)
        const save = { version: 0, feeds: [] }
        expect((await editor.ask("/admin/api/settings", { method: "PATCH", json: save })).status).toBe(403)
        expect((await editor.ask("/admin")).headers.get("location")).toBe("/admin/setup")
        expect((await editor.ask("/admin/setup")).status).toBe(200)

        const code = await setupCode()
        await editor.api("POST", "setup", { name: "Ada's notes", code: "0".repeat(32), sample: true }, 403)
        expect(await editor.api("POST", "setup", { name: "Ada's notes", code, sample: true }, 201)).toEqual({
          url: "/admin",
        })
        if (runtime === "bun") expect(server.output()).toContain("its setup code is " + code)
        expect((await editor.ask("/admin")).status).toBe(200)
        expect((await editor.ask("/admin/setup")).status).toBe(404)
        await editor.api("PATCH", "settings", save)

        const home = (await visitor.ask("/")).text
        for (const part of ["<h1>Ada&#39;s notes</h1>", 'href="/posts/welcome"', ">Home</a>"])
          expect(home).toContain(part)
      })

      test("another account is no member, and finds no wizard", async () => {
        const grace = new Browser(() => server)
        expect((await grace.ask("/auth/signup", { json: account("Grace") })).status).toBe(200)
        expect((await grace.ask("/auth/signup", { json: account("Ada") })).status).toBe(409)
        expect((await grace.ask("/admin")).status).toBe(403)
        expect((await grace.ask("/admin/setup")).status).toBe(404)
      })

      test("a post with a component is seen in the live preview, and by visitors once it is published", async () => {
        const path = "/posts/callouts"
        const callout = ["callout", { type: "tip", title: "Note" }, ["p", {}, "Look here."]]
        const entry = { id: "callouts", path, data: { title: "Callouts", date: "2026-12-01" } }
        await editor.api("POST", "c/posts", { ...entry, body: ["root", {}, callout] }, 201)

        const { url } = await editor.api("POST", "preview", { collection: "posts", id: "callouts" })
        const draft = await editor.ask(url as string)
        expect(draft.status).toBe(200)
        expect(draft.text).toContain('<aside class="callout-tip"><strong>Note</strong>')
        expect(draft.text).toContain("Look here.")
        await editor.api("DELETE", "preview", {})
        expect((await visitor.ask(path)).status).toBe(404)

        await editor.api("POST", "c/posts/callouts/publish", { version: 1 })
        const page = await visitor.ask(path)
        expect([page.status, page.text.includes('<aside class="callout-tip"><strong>Note</strong>')]).toEqual([
          200,
          true,
        ])
        expect((await visitor.ask("/")).text).toContain('href="/posts/callouts"')
        const feed = await visitor.ask("/feed.xml")
        expect([feed.status, feed.headers.get("content-type")]).toEqual([200, "application/rss+xml; charset=utf-8"])
        expect(feed.text).toContain("<title>Callouts</title>")
        expect(feed.text).toContain("<pubDate>Tue, 01 Dec 2026 00:00:00 GMT</pubDate>")

        for (const [id, date] of [
          ["no-month", "2026-99-99"],
          ["no-day", "2026-02-30"],
        ] as const)
          await editor.publish("posts", {
            id,
            path: "/posts/" + id,
            data: { title: id, date },
            body: markdown("Undated."),
          })
        const next = (await visitor.ask("/feed.xml")).text
        for (const id of ["no-month", "no-day"]) expect(next).toContain("<title>" + id + "</title>")
        expect(next.match(/<pubDate>/g)).toHaveLength(1)
      })

      test("an edit reaches a page another instance has cached", async () => {
        const path = "/posts/callouts"
        // the announce of the publish before runs in the background and drops the page once more
        const cached = async () => (await visitor.ask(path)).headers.get("x-hamur-cache")
        let status = await cached()
        for (const until = Date.now() + 20_000; status !== "HIT" && Date.now() < until; status = await cached())
          await Bun.sleep(100)
        expect(status).toBe("HIT")
        await editor.api("PATCH", "c/posts/callouts", {
          version: 2,
          data: { title: "Callouts, again", date: "2026-12-01" },
        })
        expect((await visitor.ask(path)).text).toContain("<h1>Callouts, again</h1>")
      })

      test("a docs page of a file is edited in the admin", async () => {
        const before = (await visitor.ask("/docs/guide")).text
        for (const part of ["<h1>Guide</h1>", "From the file."]) expect(before).toContain(part)
        const { items } = await editor.api("GET", "c/docs", undefined)
        const id = encodeURIComponent((items as Array<{ id: string }>)[0]!.id)
        const { version } = await editor.api("PATCH", "c/docs/" + id, {
          version: 0,
          data: { title: "Guide" },
          body: markdown("From the admin."),
        })
        await editor.api("POST", "c/docs/" + id + "/publish", { version })
        const after = (await visitor.ask("/docs/guide")).text
        expect([after.includes("From the admin."), after.includes("From the file.")]).toEqual([true, false])
      })

      // the limits are the app's own code; only here can a request name the address it comes from
      if (runtime === "bun") {
        const login = async (from: string, email: string, password: string) =>
          (await new Browser(() => server).ask("/auth/login", { from, json: { email, password } })).status
        /** The windows follow the clock, so a test that starts near the end of a minute waits for the next. */
        const newWindow = async () => {
          const into = Date.now() % 60_000
          if (into > 30_000) await Bun.sleep(60_000 - into + 100)
        }

        test(
          "guesses at one account are limited however its email is spelled, and lock out nobody at another address",
          async () => {
            await newWindow()
            const { email, password } = account("Ada")
            for (let spaces = 0; spaces < 5; spaces++)
              expect(await login("203.0.113.9", email + " ".repeat(spaces), "a guess")).toBe(401)
            expect(await login("203.0.113.9", " " + email.toUpperCase(), password)).toBe(429)
            expect(await login("203.0.113.10", email, password)).toBe(200)
          },
          TIMEOUT,
        )

        test(
          "one address signs up twenty times a minute and logs in twenty times, whatever the emails",
          async () => {
            await newWindow()
            const from = "203.0.113.20"
            const each = (ask: (name: string) => Promise<number>) =>
              Promise.all(Array.from({ length: 21 }, (_, index) => ask("User" + index)))
            const signups = await each(
              async (name) =>
                (await new Browser(() => server).ask("/auth/signup", { from, json: account(name) })).status,
            )
            expect(signups.sort()).toEqual([...Array<number>(20).fill(200), 429])
            const logins = await each((name) => login(from, name + "@nowhere.example", "a guess"))
            expect(logins.sort()).toEqual([...Array<number>(20).fill(401), 429])
          },
          TIMEOUT,
        )
      }
    })

    describe("two sites on two domains, made by signup while one deployment runs", () => {
      const BASE = "base.test"
      let root: string
      let server: Server | undefined

      beforeAll(async () => {
        root = await starter(runtime, {}, [
          ["hamur.config.ts", '  framework: "html",', `  framework: "html",\n  site: { url: "https://${BASE}" },`],
          [
            "hamur.config.ts",
            '"cache:tags": dbStorage({})',
            '"cache:tags": dbStorage({}), data: dbStorage({}), session: dbStorage({})',
          ],
          [
            "hamur.config.ts",
            'cms({ users: "server/cms-users.ts" })',
            'cms({ users: "server/cms-users.ts", tenancy: { baseDomain: "sites.test" } })',
          ],
        ])
      }, TIMEOUT)

      afterAll(async () => {
        await server?.stop()
        if (root) await removeDirectory(root)
      })

      const SITES = [
        { slug: "north", name: "North", env: {}, title: "without HAMUR_ORIGIN" },
        { slug: "south", name: "South", env: { HAMUR_ORIGIN: "https://" + BASE }, title: "with HAMUR_ORIGIN" },
      ]
      SITES.forEach(({ slug, name, env, title }, index) =>
        test(
          title,
          async () => {
            await server?.stop()
            server = undefined
            const running = (server = await serve(root, runtime, env, "https"))
            const owner = new Browser(() => running, BASE)
            const { name: _, ...credentials } = account("Ada")
            if (index === 0) {
              expect((await owner.ask("/auth/signup", { json: account("Ada") })).status).toBe(200)
              await owner.api("POST", "setup", { name: "Base", code: await setupCode(), sample: true }, 201)
            } else expect((await owner.ask("/auth/login", { json: credentials })).status).toBe(200)

            const made = await owner.api("POST", "signup", { name, slug }, 201)
            const link = new URL(made.url as string)
            expect(link.origin).toBe(`https://${slug}.sites.test`)
            const admin = new Browser(() => running, link.host)
            const opened = await admin.ask(link.pathname + link.search, { referer: `https://${BASE}/` })
            expect([opened.status, opened.headers.get("location")]).toEqual([303, "/admin"])
            const body = markdown("Only on " + name)
            await admin.publish("posts", { id: slug, path: "/posts/" + slug, data: { title: name + " post" }, body })

            const hosts = [BASE, ...SITES.slice(0, index + 1).map((site) => site.slug + ".sites.test")]
            for (const host of hosts) {
              const visitor = new Browser(() => running, host)
              const own = host === link.host
              for (const round of [1, 2]) {
                const home = (await visitor.ask("/")).text
                expect([host, round, home.includes(`<h1>${name}</h1>`), home.includes(name + " post")]).toEqual([
                  host,
                  round,
                  own,
                  own,
                ])
                const post = await visitor.ask("/posts/" + slug)
                expect([host, round, post.status, post.text.includes("Only on " + name)]).toEqual([
                  host,
                  round,
                  own ? 200 : 404,
                  own,
                ])
              }
            }
          },
          TIMEOUT,
        ),
      )
    })
  })
}
