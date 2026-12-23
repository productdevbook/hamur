import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { configureAppKey, createAppKey } from "../../packages/hamur/src/server/crypto/app-key.ts"
import { createEvent } from "../../packages/hamur/src/server/event.ts"
import { useSession } from "../../packages/hamur/src/server/session.ts"
import { memoryDriver } from "../../packages/hamur/src/server/storage/drivers/memory.ts"
import { mountStorage, unmountStorage } from "../../packages/hamur/src/server/storage/index.ts"
import { linkPackages } from "../../tests/utils/app.ts"

const repo = join(import.meta.dir, "../..")
const samples = join(import.meta.dir, "samples")

const cases = [
  ["vue", "vue/post-state.vue"],
  ["vue", "vue/page-meta.vue"],
  ["svelte", "svelte/post-state.svelte"],
  ["svelte", "svelte/page-meta.svelte"],
  ["vue", "i18n/vue/app.vue"],
  ["svelte", "i18n/svelte/app.svelte"],
  ["vue", "vue/user-session.vue"],
  ["svelte", "svelte/user-session.svelte"],
  ["vue", "image/vue/hero.vue"],
  ["svelte", "image/svelte/hero.svelte"],
  ["vue", "rendering/vue/streamed.vue"],
  ["svelte", "rendering/svelte/streamed.svelte"],
  ["vue", "icon/vue/icons.vue"],
  ["vue", "scripts/vue/consent-banner.vue"],
  ["svelte", "scripts/svelte/consent-banner.svelte"],
  ["vue", "devtools/vue/clock.vue"],
  ["svelte", "devtools/svelte/clock.svelte"],
  ["vue", "pwa/vue/update-prompt.vue"],
  ["svelte", "pwa/svelte/update-prompt.svelte"],
  ["vue", "vue/todo-list.vue"],
  ["svelte", "svelte/todo-list.svelte"],
  ["vue", "vue/mail-welcome.vue"],
  ["vue", "vue/layout-suspense.vue"],
  ["svelte", "svelte/mail-welcome.svelte"],
] as const

test.each(cases)("the %s sample %s compiles", async (library, file) => {
  const { default: adapter } = await import(join(repo, "packages", `adapter-${library}`, "src", "adapter.ts"))
  const result = await Bun.build({
    entrypoints: [join(samples, file)],
    target: "bun",
    external: ["@hamur/*", "#server", "vue", "vue/*", "svelte", "svelte/*"],
    plugins: adapter.plugins({
      target: "server",
      dev: false,
      rootDir: join(repo, "packages", `adapter-${library}`),
      buildDir: "",
    }),
  })
  expect(result.logs.filter((log: { level: string }) => log.level === "error")).toEqual([])
  expect(result.success).toBe(true)
  if (file.includes("meta")) expect(await result.outputs[0]!.text()).toMatch(/\bmeta\b/)
})

describe("the OpenAPI guard sample", () => {
  const saved = process.env.DOCS_TOKEN
  afterEach(() => {
    if (saved === undefined) delete process.env.DOCS_TOKEN
    else process.env.DOCS_TOKEN = saved
  })

  const status = async (path: string, authorization?: string) => {
    const { docsGuard } = await import(join(samples, "server/openapi-guard.ts"))
    const headers = authorization === undefined ? undefined : { authorization }
    const event = createEvent(new Request(`http://localhost${path}`, { headers }))
    try {
      const value = await docsGuard.server({
        event,
        input: undefined,
        context: event.context,
        next: async () => undefined,
      })
      return value === undefined ? "next" : (value as Response).status
    } catch (error) {
      return (error as { status?: number }).status
    }
  }

  test.each([undefined, ""])("answers 401 to every header when DOCS_TOKEN is %p", async (token) => {
    if (token === undefined) delete process.env.DOCS_TOKEN
    else process.env.DOCS_TOKEN = token
    for (const authorization of ["Bearer undefined", "Bearer ", "Bearer", undefined]) {
      expect(await status("/_hamur/openapi.json", authorization)).toBe(401)
    }
  })

  test("lets the token through and refuses another one", async () => {
    process.env.DOCS_TOKEN = "t0k3n"
    expect(await status("/_hamur/openapi.json", "Bearer t0k3n")).toBe("next")
    expect(await status("/_hamur/openapi.json", "Bearer x")).toBe(401)
    expect(await status("/api/hello")).toBe("next")
  })
})

describe("the two-instance cache sample", () => {
  afterEach(() => unmountStorage("cache"))

  test("instances on one cache mount share entries and see each other's revalidation, and keep their own in-flight calls", async () => {
    mountStorage("cache", memoryDriver())
    const { createInstance } = await import(join(samples, "caching/instances.ts"))
    let loads = 0
    const load = async (slug: string) => {
      const run = ++loads
      await Bun.sleep(5)
      return `${slug} v${run}`
    }
    const first = createInstance(load)
    const second = createInstance(load)

    const filled = await Promise.all([first.getTitle("hello"), second.getTitle("hello")])
    expect(filled.sort()).toEqual(["hello v1", "hello v2"])
    expect(loads).toBe(2)
    expect(await Promise.all([first.getTitle("hello"), first.getTitle("hello")])).toHaveLength(2)
    expect(loads).toBe(2)

    await second.publish()
    const reread = await first.getTitle("hello")
    expect(reread).toBe("hello v3")
    expect(await second.getTitle("hello")).toBe(reread)
    expect(loads).toBe(3)
  })
})

describe("the guards of the migration guides", () => {
  type Event = ReturnType<typeof createEvent>
  type Step = {
    server(options: { event: Event; input: undefined; context: object; next(): Promise<unknown> }): unknown
  }
  const request = (cookie: string) => createEvent(new Request("https://app.test/admin", { headers: { cookie } }))
  const signedIn = async () => {
    const event = request("")
    await (await useSession(event)).update({ user: "ada" })
    return event.response.headers.getSetCookie()[0]!.split(";")[0]!
  }
  const FORGED = ["user=ada", "session=ada", "__Host-hamur-session=ada", "hamur-session=ada"].join("; ")

  beforeAll(() => configureAppKey(createAppKey(), { dev: false, warn: () => {} }))
  afterAll(() => configureAppKey(undefined, { dev: false, warn: () => {} }))

  const outcome = async (steps: Step[], event: Event) => {
    try {
      for (const step of steps)
        await step.server({ event, input: undefined, context: event.context, next: async () => undefined })
      return "next"
    } catch {
      return "refused"
    }
  }

  test.each([
    ["migrate-astro/server/middleware.ts", ["session", "admin"]],
    ["migrate-fresh/server/middleware.ts", ["session", "admin"]],
    ["migrate-sveltekit/server/middleware.ts", ["session", "admin"]],
    ["migrate-vike/server/guard.ts", ["admin"]],
  ])("%s refuses a cookie the visitor wrote and takes the one of the session", async (file, names) => {
    const module = (await import(join(samples, file))) as Record<string, Step>
    const steps = names.map((name) => module[name]!)
    expect(await outcome(steps, request(FORGED))).toBe("refused")
    expect(await outcome(steps, request(await signedIn()))).toBe("next")
  })

  test("migrate-solidstart/server/middleware.ts reads the user from the session only", async () => {
    const { onRequest } = (await import(join(samples, "migrate-solidstart/server/middleware.ts"))) as Record<
      string,
      Step
    >
    const forged = request(FORGED)
    await outcome([onRequest!], forged)
    expect(forged.context.user).toBeNull()
    const own = request(await signedIn())
    await outcome([onRequest!], own)
    expect(own.context.user).toBe("ada")
  })

  test("migrate-react-router/server/viewer.ts redirects a visitor who wrote the cookie", async () => {
    const { getViewer } = await import(join(samples, "migrate-react-router/server/viewer.ts"))
    await expect(getViewer(undefined, { event: request(FORGED) })).rejects.toMatchObject({ to: "/login" })
    expect(await getViewer(undefined, { event: request(await signedIn()) })).toEqual({ user: "ada" })
  })
})

describe("the CLI shell samples that make no request", () => {
  let root = ""

  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), "hamur-docs-cli-"))
    await Bun.write(join(root, "package.json"), JSON.stringify({ name: "cli-sample", private: true, type: "module" }))
    await Bun.write(
      join(root, "hamur.config.ts"),
      'import { defineConfig } from "hamur";\n\nexport default defineConfig(() => ({ framework: "html" }));\n',
    )
    await Bun.write(
      join(root, "app/pages/index.ts"),
      'export default function Home(): string {\n  return "<h1>Home</h1>";\n}\n',
    )
    await linkPackages(root)
  })

  afterAll(() => rm(root, { recursive: true, force: true }))

  const expected: Record<string, string> = {
    "add page about": "Wrote app/pages/about.ts",
    routes: "/about",
    "info --markdown": "```text",
    typegen: "Wrote",
    "cleanup --dry-run": "Would remove .hamur",
    "docs routing": "https://server.hamur.dev/routing",
  }

  test("every line of cli/local.sh exits 0 and prints what the page says", async () => {
    const lines = (await Bun.file(join(samples, "cli/local.sh")).text()).split("\n").filter(Boolean)
    expect(lines.map((line) => line.replace(/^hamur /, ""))).toEqual(Object.keys(expected))
    for (const line of lines) {
      const proc = Bun.spawn(
        [process.execPath, join(repo, "packages/hamur/bin/hamur.ts"), ...line.split(/\s+/).slice(1)],
        {
          cwd: root,
          stdout: "pipe",
          stderr: "pipe",
          env: { ...process.env, HOME: root, NO_COLOR: "1", BROWSER: "none" },
        },
      )
      const [stdout, stderr, code] = await Promise.all([
        new Response(proc.stdout).text(),
        new Response(proc.stderr).text(),
        proc.exited,
      ])
      expect(code, `${line}\n${stdout}${stderr}`).toBe(0)
      expect(stdout, line).toContain(expected[line.replace(/^hamur /, "")]!)
    }
  }, 120_000)
})

describe("the recipe samples that run in process", () => {
  const cookieOf = (event: ReturnType<typeof createEvent>) =>
    event.response.headers
      .getSetCookie()
      .map((header) => header.split(";")[0])
      .join("; ")
  const requestWith = (cookie?: string) =>
    createEvent(new Request("https://app.test/", cookie ? { headers: { cookie } } : {}))

  describe("auth with sessions", () => {
    type Event = ReturnType<typeof createEvent>
    let auth: {
      requireUserSession(event: Event): Promise<{ user: unknown }>
      clearUserSession(event: Event): Promise<void>
    }
    let sample: {
      accounts: Map<string, unknown>
      signUp(event: Event, name: string, password: string): Promise<unknown>
      signIn(event: Event, name: string, password: string): Promise<unknown>
    }

    beforeAll(async () => {
      mock.module("#hamur/auth/options", () => ({
        session: {
          name: "__Host-hamur-auth",
          password: "a-password-that-is-32-chars-long",
          maxAge: 3600,
          cookie: { httpOnly: true, secure: true, sameSite: "lax", path: "/" },
        },
      }))
      auth = await import("../../packages/auth/src/server/session.ts")
      mock.module("@hamur/auth/server", () => ({ ...auth }))
      sample = await import(join(samples, "recipes/auth-sessions.ts"))
    })

    test("a sign-up opens a session that the next request reads, and a log-out ends it", async () => {
      sample.accounts.clear()
      const signUp = requestWith()
      await sample.signUp(signUp, "ada", "correct horse battery")
      const cookie = cookieOf(signUp)
      expect(cookie).toStartWith("__Host-hamur-auth=")
      expect((await auth.requireUserSession(requestWith(cookie))).user).toMatchObject({ name: "ada" })

      const logOut = requestWith(cookie)
      await auth.clearUserSession(logOut)
      await expect(auth.requireUserSession(requestWith(cookieOf(logOut)))).rejects.toMatchObject({ status: 401 })
      await expect(auth.requireUserSession(requestWith())).rejects.toMatchObject({ status: 401 })
    }, 30_000)

    test("a wrong password and an unknown name get the same 401 and no cookie; the right password signs in", async () => {
      sample.accounts.clear()
      await sample.signUp(requestWith(), "grace", "correct horse battery")
      const wrong = requestWith()
      await expect(sample.signIn(wrong, "grace", "wrong")).rejects.toMatchObject({
        status: 401,
        message: "Wrong name or password",
      })
      const unknown = requestWith()
      await expect(sample.signIn(unknown, "nobody", "wrong")).rejects.toMatchObject({
        status: 401,
        message: "Wrong name or password",
      })
      expect(cookieOf(wrong) + cookieOf(unknown)).toBe("")
      const right = requestWith()
      await sample.signIn(right, "grace", "correct horse battery")
      expect((await auth.requireUserSession(requestWith(cookieOf(right)))).user).toMatchObject({ name: "grace" })
      await expect(sample.signUp(requestWith(), "grace", "another password")).rejects.toMatchObject({ status: 409 })
    }, 30_000)
  })

  test("the database recipe adds, lists and removes notes on the SQLite its migration made", async () => {
    const { createDatabase } = await import("../../packages/db/src/runtime/database.ts")
    const { default: openBunSqlite } = await import("../../packages/db/src/connectors/bun-sqlite.ts")
    const { addNote, listNotes, removeNote } = await import(join(samples, "recipes/database-notes.ts"))
    const db = createDatabase("default", "sqlite", () =>
      openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }),
    )
    try {
      await db.exec(await Bun.file(join(samples, "recipes/database-migration.sql")).text())
      const first = await addNote(db, "first")
      await addNote(db, "second")
      expect(first).toMatchObject({ id: 1, body: "first" })
      expect((await listNotes(db)).map((note: { body: string }) => note.body)).toEqual(["second", "first"])
      await removeNote(db, first.id)
      expect(await listNotes(db)).toHaveLength(1)
      await expect(removeNote(db, first.id)).rejects.toMatchObject({ status: 404, message: "Note not found" })
    } finally {
      await db.close()
    }
  })

  describe("file uploads", () => {
    let base = ""
    let store: { storeImage(file: File): Promise<{ pathname: string; size: number }> }

    beforeAll(async () => {
      base = await mkdtemp(join(tmpdir(), "hamur-docs-blob-"))
      const { default: openFs } = await import("../../packages/blob/src/drivers/fs.ts")
      const { createBlobStore } = await import("../../packages/blob/src/runtime/store.ts")
      const { ensureBlob } = await import("../../packages/blob/src/server/ensure.ts")
      const blobStore = createBlobStore(async () => openFs({ driver: "fs", base }, () => undefined))
      mock.module("@hamur/blob/server", () => ({ ensureBlob, useBlob: () => blobStore }))
      store = await import(join(samples, "recipes/file-uploads.ts"))
    })

    afterAll(() => rm(base, { recursive: true, force: true }))

    test("an image under the limit is stored and a text file or a large image is refused with a 400", async () => {
      const stored = await store.storeImage(new File([new Uint8Array(10)], "a.png", { type: "image/png" }))
      expect(stored.pathname).toStartWith("images/")
      expect(stored.size).toBe(10)
      await expect(store.storeImage(new File(["hello"], "a.txt", { type: "text/plain" }))).rejects.toMatchObject({
        status: 400,
        message: "File type text/plain is not allowed (allowed: image)",
      })
      await expect(
        store.storeImage(new File([new Uint8Array(3 * 1024 * 1024)], "big.png", { type: "image/png" })),
      ).rejects.toMatchObject({ status: 400 })
    })
  })
})
