import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdir, readFile, readdir, symlink } from "node:fs/promises"
import { join } from "node:path"
import { build } from "../../hamur/src/build/build.ts"
import { createContext } from "../../hamur/src/build/context.ts"
import { png } from "../../../tests/utils/png.ts"
import { createApp, serveOutput, type FakeApp, type ServedOutput } from "../../../tests/utils/app.ts"
import { openSqlite } from "../../../tests/utils/sqlite.ts"
import { runDbCommand } from "../../db/src/cli.ts"
import { parse } from "../../hamur/src/shared/serialize.ts"

const PACKAGES = join(import.meta.dir, "../..")
const TIMEOUT = 180_000
const KEY = Buffer.from(new Uint8Array(32).fill(9)).toString("base64url")
const APP_POLICY = "default-src 'self'"
const BOTH = `${APP_POLICY}, frame-ancestors 'none'`

const CONTENT_CONFIG = `import { defineCollection, defineContentConfig } from "@hamur/content"
const title = { type: "object", properties: { title: { type: "string" } }, required: ["title"] }
const schema = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate: (value) =>
      typeof value?.title === "string" ? { value } : { issues: [{ message: "Expected a string", path: [{ key: "title" }] }] },
    jsonSchema: { input: () => title, output: () => title },
  },
}
export default defineContentConfig({ collections: { posts: defineCollection({ type: "page", store: "db", schema }) } })
`

const LOGIN = `import { setUserSession } from "@hamur/auth/server";
import { defineHandler } from "hamur/server";
export const login = defineHandler({ route: "/test/login", method: "POST", raw: true, async handler(_, { event }) {
  const { user } = await event.request.json();
  await setUserSession(event, { user: { id: user } });
  return { user };
} });
`

const USERS = `import type { CmsUsers } from "@hamur/cms/server";
export default ((ids) => ids.map((id) => ({ id, email: id + "@a.test", emailVerified: true }))) satisfies CmsUsers;
`

const SITE_ROUTE = `import { useMenu, useTenant } from "@hamur/cms/server";
import { defineHandler } from "hamur/server";
export const site = defineHandler({ route: "/test/site", method: "GET", handler: async (_, { event }) => ({
  menu: await useMenu(event, "main"),
  plan: (await useTenant(event))?.plan ?? null,
}) });
`

const EVENTS_ROUTE = `import { queryCollection } from "@hamur/content/server";
import { defineHandler } from "hamur/server";
export const events = defineHandler({ route: "/test/events", method: "GET", handler: (_, { event }) =>
  queryCollection(event, "events").select("title").all() });
`

const THEME_ROUTE = `import { useTenant } from "@hamur/cms/server";
import { defineHandler } from "hamur/server";
export const theme = defineHandler({ route: "/test/theme", method: "GET", cache: { maxAge: 600 }, handler: async (_, { event }) => ({
  theme: (await useTenant(event))?.settings.theme ?? null,
}) });
`

const EXTENSION = `import { defineCmsExtension } from "@hamur/cms/client";
export default defineCmsExtension({
  name: "acme-shop",
  pages: [{ path: "acme-stock", title: "Stock", can: "Cms::settings", element: () => import("./stock-page.ts") }],
});
`

const STOCK_PAGE = `export default class extends HTMLElement {
  connectedCallback() { this.textContent = "stock of acme"; }
}
`

const WRITE_ROUTE = `import { cmsEntry } from "@hamur/cms/server";
import { defineHandler } from "hamur/server";
export const write = defineHandler({ route: "/test/write", method: "POST", raw: true, async handler(_, { event }) {
  const { id, ...change } = await event.request.json();
  return cmsEntry(event, "posts").update(id, change);
} });
`

const TENANTS = `{ url: "https://base.test", tenants: [{ id: "a", hosts: ["a.test"], url: "https://a.test" }, { id: "b", hosts: ["b.test"], url: "https://b.test" }] }`

let app: FakeApp
let server: ServedOutput
let database: string
const cookies = new Map<string, string>()

/** A request to the served app as `host`, signed in as `user` there, with `json` sent from the tenant's own pages. */
function call(
  host: string,
  path: string,
  init: { method?: string; user?: string; json?: unknown; headers?: Record<string, string> } = {},
): Promise<Response> {
  const headers: Record<string, string> = {
    host,
    ...(init.user ? { cookie: cookies.get(`${init.user}@${host}`)! } : {}),
  }
  if (init.json !== undefined) Object.assign(headers, { "content-type": "application/json", origin: `https://${host}` })
  return fetch(`${server.origin}${path}`, {
    method: init.method ?? "GET",
    redirect: "manual",
    headers: { ...headers, ...init.headers },
    ...(init.json === undefined ? {} : { body: JSON.stringify(init.json) }),
  })
}

async function signIn(user: string, host: string): Promise<void> {
  const response = await fetch(`${server.origin}/test/login`, {
    method: "POST",
    headers: { host, "content-type": "application/json" },
    body: JSON.stringify({ user }),
  })
  expect(response.status).toBe(200)
  cookies.set(
    `${user}@${host}`,
    response.headers
      .getSetCookie()
      .map((cookie) => cookie.split(";")[0])
      .join("; "),
  )
}

const answer = async (response: Response) => [response.status, await response.json()]

beforeAll(async () => {
  const imports = ["content", "db", "auth", "blob", "cms", "image"]
    .map((name) => `import ${name} from ${JSON.stringify(join(PACKAGES, name, "src/index.ts"))}`)
    .join("\n")
  app = await createApp({
    "app/pages/index.ts": `import { useSearchCollection } from "@hamur/content/html";
export default () => "home " + useSearchCollection("posts").status;`,
    "app/pages/[...slug].ts": 'export default () => "app page";',
    "content.config.ts": CONTENT_CONFIG,
    "server/index.ts":
      'export { login } from "./login.ts";\nexport { site } from "./site.ts";\nexport { events } from "./shows.ts";\nexport { write } from "./write.ts";\nexport { theme } from "./theme.ts";\n',
    "server/write.ts": WRITE_ROUTE,
    "server/theme.ts": THEME_ROUTE,
    "cms/shop.ts": EXTENSION,
    "cms/stock-page.ts": STOCK_PAGE,
    "server/shows.ts": EVENTS_ROUTE,
    "server/site.ts": SITE_ROUTE,
    "server/login.ts": LOGIN,
    "server/cms-users.ts": USERS,
  })
  database = join(app.root, ".data/site.sqlite")
  await app.write(
    "hamur.config.ts",
    `${imports}
import { defineConfig } from ${JSON.stringify(join(PACKAGES, "hamur/src/config/use.ts"))}
export default defineConfig(() => ({
  framework: "html",
  preset: "bun",
  markdown: { latexMath: true, underline: true },
  app: { origin: "https://base.test" },
  site: ${TENANTS},
  routeRules: { "/**": { headers: { "content-security-policy": ${JSON.stringify(APP_POLICY)} } } },
  use: [content(), db({ connections: { default: { connector: "bun-sqlite", path: ${JSON.stringify(database)} } } }), auth({ redirect: { login: "/enter" } }), blob(), cms({ users: "server/cms-users.ts", search: { collections: ["posts"] }, extensions: ["./cms/shop.ts"], themes: ["paper", "ink"] }), image({ widths: [256] })],
}))`,
  )
  await mkdir(join(app.root, "node_modules/@hamur"), { recursive: true })
  for (const name of ["adapter-html", "auth", "content", "cms", "blob", "image"])
    await symlink(join(PACKAGES, name), join(app.root, "node_modules/@hamur", name))
  await mkdir(join(app.root, ".data"), { recursive: true })
  const migrating = await createContext({ rootDir: app.root })
  expect(await runDbCommand({ command: "migrate", out: () => {} }, migrating)).toBe(0)
  await migrating.hooks.callHook("close")
  const sqlite = openSqlite(database)
  const now = new Date().toISOString()
  const member = sqlite.prepare(
    "insert into cms_memberships (tenant_id, user_id, role, created_at) values (?, ?, ?, ?)",
  )
  for (const [tenant, user, role] of [
    ["a", "ada", "admin"],
    ["a", "bob", "editor"],
    ["a", "cy", "author"],
    ["b", "grace", "admin"],
  ])
    member.run(tenant, user, role, now)
  sqlite.close()
  await build(await createContext({ rootDir: app.root }))
  server = await serveOutput(app.root, "bun", { HAMUR_KEY: KEY })
  for (const [user, host] of [
    ["ada", "a.test"],
    ["bob", "a.test"],
    ["cy", "a.test"],
    ["grace", "a.test"],
    ["grace", "b.test"],
  ])
    await signIn(user!, host!)
}, TIMEOUT)

afterAll(async () => {
  await server?.stop()
  await app?.cleanup()
})

describe("the admin as served", () => {
  test("below admin.path the admin answers before the app's catch-all page, with the app's policy and its own", async () => {
    for (const path of ["/admin", "/admin/c/posts", "/admin/c/posts/new"]) {
      const page = await call("a.test", path, { user: "ada" })
      expect([path, page.status, page.headers.get("content-type")]).toEqual([path, 200, "text/html; charset=utf-8"])
      expect(await page.text()).toContain('<script type="application/json" id="hamur-cms-admin">')
      expect(page.headers.get("content-security-policy")).toBe(BOTH)
    }
    const api = await call("a.test", "/admin/api/dashboard", { user: "ada" })
    expect(await answer(api)).toEqual([200, { recent: [], scheduled: [], review: [], searchIndex: [] }])
    expect(api.headers.get("content-security-policy")).toBe(BOTH)
    const outside = await call("a.test", "/about", { user: "ada" })
    expect(await outside.text()).toContain("app page")
    expect(outside.headers.get("content-security-policy")).toBe(APP_POLICY)
  })

  test("content.config.ts reaches the server bundle, which validates a save, with the definers of @hamur/content and not its build", async () => {
    const dir = join(app.root, ".output/server")
    const files = (await readdir(dir, { recursive: true })).filter((file) => file.endsWith(".mjs"))
    const texts = await Promise.all(files.map((file) => readFile(join(dir, file), "utf8")))
    expect(files.filter((_, index) => texts[index]!.includes("gzip-worker"))).toEqual([])
  })

  test("without a session a page sends to the app's sign-in page through admin.path/sign-in, and the API is 401", async () => {
    const page = await call("a.test", "/admin/c/posts")
    expect([page.status, page.headers.get("location")]).toEqual([302, "/admin/sign-in?redirect=%2Fadmin%2Fc%2Fposts"])
    expect(page.headers.get("content-security-policy")).toBe(BOTH)
    const signIn = await call("a.test", "/admin/sign-in?redirect=%2Fadmin%2Fc%2Fposts")
    expect(signIn.headers.get("location")).toBe("/enter?redirect=%2Fadmin%2Fc%2Fposts")
    expect((await call("a.test", "/admin/api/dashboard")).status).toBe(401)
  })

  test("writes through the router: the schema's 422, an editor's publish and what the policies refuse an author", async () => {
    expect(
      await answer(
        await call("a.test", "/admin/api/c/posts", {
          method: "POST",
          user: "ada",
          json: { id: "bad", data: { title: 1 } },
        }),
      ),
    ).toEqual([
      422,
      { message: "posts/bad: title: Expected a string", issues: [{ message: "Expected a string", path: ["title"] }] },
    ])
    expect(
      await answer(
        await call("a.test", "/admin/api/c/posts", {
          method: "POST",
          user: "bob",
          json: { id: "hi", data: { title: "Hi" } },
        }),
      ),
    ).toEqual([201, { id: "hi", version: 1 }])
    expect(
      await answer(
        await call("a.test", "/admin/api/c/posts/hi/publish", { method: "POST", user: "bob", json: { version: 1 } }),
      ),
    ).toEqual([200, { version: 2, status: "published" }])
    expect(
      await answer(
        await call("a.test", "/admin/api/c/posts/hi", {
          method: "PATCH",
          user: "cy",
          json: { version: 2, data: { title: "Ho" } },
        }),
      ),
    ).toEqual([403, { message: "Forbidden" }])
    expect(await answer(await call("a.test", "/admin/api/menus", { user: "cy" }))).toEqual([
      403,
      { message: "Forbidden" },
    ])
  })

  test("the source of a document is read by the bundle, whose markdown options make no node a save refuses", async () => {
    const read = await call("a.test", "/admin/api/markdown", {
      method: "POST",
      user: "ada",
      json: { collection: "posts", markdown: "$x$ and _y_" },
    })
    expect(await answer(read)).toEqual([200, { body: ["root", {}, ["p", {}, "$x$ and ", ["em", {}, "y"]]] }])
  })

  test("useMenu and useTenant in the app's server code: a menu's entry follows its slug change, whose old path redirects", async () => {
    const site = async () => answer(await call("a.test", "/test/site"))
    expect(await site()).toEqual([200, { menu: [], plan: null }])
    const write = async (method: string, path: string, json: unknown) =>
      (await call("a.test", `/admin/api/${path}`, { method, user: "ada", json })).status
    expect(await write("POST", "c/posts", { id: "nav", path: "/nav", data: { title: "Nav" } })).toBe(201)
    expect(await write("POST", "c/posts/nav/publish", { version: 1 })).toBe(200)
    const items = [
      { label: "Nav", entry: "posts/nav" },
      { label: "Out", url: "https://x.test" },
    ]
    expect(await write("POST", "menus", { name: "main", items })).toBe(201)
    expect(await site()).toEqual([200, { menu: [{ ...items[0], url: "/nav" }, items[1]], plan: null }])
    expect(await write("PATCH", "c/posts/nav", { version: 2, path: "/menu" })).toBe(200)
    expect(await site()).toEqual([200, { menu: [{ ...items[0], url: "/menu" }, items[1]], plan: null }])
    const moved = await call("a.test", "/nav")
    expect([moved.status, moved.headers.get("location"), moved.headers.get("cache-control")]).toEqual([
      301,
      "/menu",
      "no-store",
    ])
    expect(await write("DELETE", "c/posts/nav", { version: 3 })).toBe(200)
  })

  test("an invite's button makes the user whose verified email was invited a member once; without mail() no one is invited", async () => {
    const invited = await call("a.test", "/admin/api/invites", {
      method: "POST",
      user: "ada",
      json: { email: "grace@b.test", role: "editor" },
    })
    expect(await answer(invited)).toEqual([
      501,
      { message: "An invite is mailed: add mail() of @hamur/mail to use in hamur.config.ts" },
    ])
    const token = "t".repeat(43)
    const sqlite = openSqlite(database)
    sqlite
      .prepare(
        "insert into cms_invites (tenant_id, token_hash, email, role, invited_by, expires_at) values ('a', ?, 'new@a.test', 'editor', 'ada', ?)",
      )
      .run(new Bun.CryptoHasher("sha256").update(token).digest("hex"), new Date(Date.now() + 60_000).toISOString())
    sqlite.close()
    await signIn("new", "a.test")
    const link = `/admin/invite?token=${token}`
    const page = await call("a.test", link, { user: "new" })
    expect([page.status, page.headers.get("cache-control")]).toEqual([200, "private, no-store"])
    expect(await page.text()).toContain(" as editor</title>")
    const accept = (user: string) =>
      call("a.test", "/admin/api/invites/accept", { method: "POST", user, json: { token } }).then(answer)
    expect(await accept("grace")).toEqual([
      403,
      {
        message: "This invite is for new@a.test. Sign in with the account of that address, then open the link again.",
      },
    ])
    expect((await call("a.test", "/admin/api/menus", { user: "new" })).status).toBe(403)
    expect(await accept("new")).toEqual([200, { role: "editor" }])
    expect((await call("a.test", "/admin/api/menus", { user: "new" })).status).toBe(200)
    const again = await call("a.test", link, { user: "new" })
    expect([again.status, await again.text()]).toEqual([
      400,
      "This invite is used, cancelled or expired. Ask for a new one.",
    ])
  })

  test("a collection made in the admin is read at /api/_cms and by queryCollection in a server route, on its own site only", async () => {
    const write = async (method: string, path: string, json: unknown) =>
      (await call("a.test", `/admin/api/${path}`, { method, user: "ada", json })).status
    const schema = { type: "object", properties: { title: { type: "string" } }, required: ["title"] }
    expect(await write("POST", "collections", { name: "events", type: "page", schema })).toBe(201)
    expect(await write("POST", "c/events", { id: "bad", data: {} })).toBe(422)
    expect(await write("POST", "c/events", { id: "fair", path: "/fair", data: { title: "The fair" } })).toBe(201)
    expect(await answer(await call("a.test", "/api/_cms/events"))).toEqual([200, []])
    expect(await write("POST", "c/events/fair/publish", { version: 1 })).toBe(200)
    expect(await answer(await call("a.test", "/api/_cms/events"))).toMatchObject([
      200,
      [{ id: "fair", path: "/fair", title: "The fair" }],
    ])
    expect(await answer(await call("a.test", "/api/_cms/events/fair"))).toMatchObject([200, { title: "The fair" }])
    expect(await answer(await call("a.test", "/test/events"))).toMatchObject([200, [{ title: "The fair" }]])
    const none = [404, { message: 'no collection "events" on this site' }]
    expect(await answer(await call("b.test", "/api/_cms/events"))).toEqual(none)
    expect(await answer(await call("b.test", "/api/_cms/events/fair"))).toEqual(none)
    expect((await call("b.test", "/test/events")).ok).toBe(false)
  })

  test("the write API and cmsEntry change an entry of the built app, whose drafts ?drafts=1 alone answers", async () => {
    const write = async (method: string, path: string, json: unknown, user = "ada") =>
      answer(await call("a.test", path, { method, user, json }))
    const data = { title: "Written" }
    expect(await write("POST", "/api/_cms/posts", { id: "api/one", data })).toEqual([
      201,
      { id: "api/one", version: 1 },
    ])
    expect(await write("PATCH", "/api/_cms/posts/api%2Fone", { version: 1, data: {} })).toMatchObject([
      422,
      { issues: [{ message: "Expected a string", path: ["title"] }] },
    ])
    expect(await write("POST", "/test/write", { id: "api/one", version: 1, data })).toEqual([200, { version: 2 }])
    const one = "/api/_cms/posts/api%2Fone"
    expect((await call("a.test", one, { user: "ada" })).status).toBe(404)
    const drafts = await call("a.test", `${one}?drafts=1`, { user: "ada" })
    expect(drafts.headers.get("cache-control")).toBe("private, no-store")
    expect(await answer(drafts)).toMatchObject([200, { entry: { title: "Written" }, status: "draft", version: 2 }])
    expect((await call("a.test", `${one}?drafts=1`)).status).toBe(401)
    expect((await call("a.test", `${one}?drafts=1`, { headers: { authorization: "Bearer nope" } })).status).toBe(401)
    expect(await write("POST", `${one}/publish`, { version: 2 })).toEqual([200, { version: 3, status: "published" }])
    expect(await answer(await call("a.test", one))).toMatchObject([200, { title: "Written" }])
    expect(await write("DELETE", one, { version: 3 })).toEqual([200, { version: 4 }])
    expect(await write("POST", `${one}/restore`, { version: 4 })).toEqual([200, { version: 5, status: "published" }])
    expect(await write("DELETE", one, { version: 5 })).toEqual([200, { version: 6 }])
    expect(await write("DELETE", `${one}?purge=1`, { version: 6 })).toEqual([200, { id: "api/one" }])
  })

  test("a feed at a path the app answers itself is refused; one under its catch-all page is not", async () => {
    const save = async (path: string) =>
      (
        await answer(
          await call("a.test", "/admin/api/settings", {
            method: "PATCH",
            user: "ada",
            json: { version: 0, feeds: [{ path, collections: ["posts"] }] },
          }),
        )
      )[1]
    expect(await save("/test/site")).toEqual({
      message: 'settings.feeds[0].path "/test/site" is answered by the app; choose another',
    })
    expect(await save("/feed.xml")).toEqual({ message: 'site "a" has no row in cms_tenants to keep settings in' })
  })

  test("a write from another origin, the site's own host on another scheme among them, is 403; one that is not JSON is 415", async () => {
    for (const origin of ["http://a.test", "https://b.test", "https://a.test:8443", "null"]) {
      const response = await call("a.test", "/admin/api/c/posts", {
        method: "POST",
        user: "ada",
        json: { data: { title: "X" } },
        headers: { origin },
      })
      expect([origin, ...(await answer(response))]).toEqual([origin, 403, { message: "Cross-origin request blocked" }])
    }
    const form = await call("a.test", "/admin/api/c/posts", {
      method: "POST",
      user: "ada",
      headers: { "content-type": "application/x-www-form-urlencoded", origin: "https://a.test" },
    })
    expect(form.status).toBe(415)
  })

  test("Share preview: the link opens the page past the caches on its own site, and reads as a visitor on another", async () => {
    const created = await call("a.test", "/admin/api/c/posts", {
      method: "POST",
      user: "bob",
      json: { id: "shared", path: "/shared", data: { title: "Shared" } },
    })
    expect(created.status).toBe(201)
    const [status, { url }] = (await answer(
      await call("a.test", "/admin/api/c/posts/shared/preview", { method: "POST", user: "bob", json: {} }),
    )) as [number, { url: string }]
    expect(status).toBe(200)
    const preview = await call("a.test", url)
    expect([preview.status, preview.headers.get("cache-control")]).toEqual([200, "private, no-store"])
    expect(preview.headers.getSetCookie()).toEqual([])
    for (const [host, path] of [
      ["a.test", "/shared"],
      ["b.test", url],
    ] as const) {
      const visitor = await call(host, path)
      expect([host, visitor.status]).toEqual([host, 200])
      expect([host, visitor.headers.get("cache-control")]).not.toEqual([host, "private, no-store"])
    }
  })

  test("a picture uploaded through the API is served by the image endpoint and the CMS's route, on its own site only", async () => {
    const picture = png(8, 4)
    const reserved = await call("a.test", "/admin/api/media", {
      method: "POST",
      user: "cy",
      json: { name: "cat.png", type: "image/png", bytes: picture.length },
    })
    expect(reserved.status).toBe(201)
    const { id, uploadURL } = (await reserved.json()) as { id: string; uploadURL: string }
    const sent = await fetch(`${server.origin}${uploadURL}`, {
      method: "PUT",
      headers: { host: "a.test", origin: "https://a.test", "content-type": "image/png" },
      body: picture,
    })
    expect(sent.status).toBe(204)
    const complete = await call("a.test", `/admin/api/media/${id}/complete`, { method: "POST", user: "cy", json: {} })
    const file = (await complete.json()) as { url: string; thumb: string; width: number }
    expect([complete.status, file.width]).toEqual([200, 8])
    expect(file.url).toBe(`/_hamur/cms/media/${id}.1.png`)
    const made = `/_hamur/image/w_256${file.url}.webp`
    expect(file.thumb).toBe(made)
    const shown = await call("a.test", made)
    expect([shown.status, shown.headers.get("content-type")]).toEqual([200, "image/webp"])
    expect(shown.headers.get("cache-control")).toStartWith("public")
    const own = await call("a.test", file.url)
    expect(own.headers.get("cache-control")).toBe("public, max-age=31536000, immutable")
    expect(new Uint8Array(await own.arrayBuffer())).toEqual(picture)
    const reference = await call("a.test", `/_hamur/cms/media/${id}`)
    expect([reference.status, reference.headers.get("location")]).toEqual([302, file.url])
    const read = async (host: string) =>
      ((await (await call(host, `/api/_cms/media?id=${id}`)).json()) as Record<string, unknown>)[id]
    expect(await read("a.test")).toEqual({
      url: file.url,
      alt: "",
      width: 8,
      height: 4,
      type: "image/png",
      position: "50% 50%",
    })
    expect(await read("b.test")).toBeNull()
    for (const url of [file.url, made]) expect([url, (await call("b.test", url)).status]).toEqual([url, 404])
    expect((await call("b.test", `/admin/api/media/${id}`, { user: "grace" })).status).toBe(404)
    expect((await call("a.test", `/admin/api/media/${id}`, { method: "DELETE", user: "cy", json: {} })).status).toBe(
      200,
    )
    for (const url of [file.url, made]) expect([url, (await call("a.test", url)).status]).toEqual([url, 404])
  })

  test("a page of an extension is served below admin.path to a member with its right alone, from one immutable file", async () => {
    const page = await call("a.test", "/admin/acme-stock", { user: "ada" })
    expect(page.status).toBe(200)
    const state = JSON.parse(/id="hamur-cms-admin">(.*?)<\/script>/s.exec(await page.text())![1]!) as {
      extensions: { script: string; list: unknown[] }
    }
    expect(state.extensions.list).toEqual([
      {
        name: "acme-shop",
        fields: [],
        pages: [{ path: "acme-stock", title: "Stock", can: "Cms::settings" }],
        panels: [],
      },
    ])
    const script = await call("a.test", state.extensions.script)
    expect([script.status, script.headers.get("cache-control")]).toEqual([200, "public, max-age=31536000, immutable"])
    expect(await script.text()).toContain("stock of acme")
    for (const path of ["/admin/acme-stock", "/admin/acme-stock/"]) {
      const refused = await call("a.test", path, { user: "bob" })
      expect([refused.status, await refused.text()]).toEqual([403, "You are not allowed to open Stock"])
    }
  })

  test("each site has the theme it chose, in a cached answer too, which a change drops; one the app dropped is none", async () => {
    const sqlite = openSqlite(database)
    for (const id of ["a", "b"])
      sqlite
        .prepare(
          "insert into cms_tenants (id, slug, name, plan, status, settings, created_at) values (?, ?, ?, 'free', 'active', '{}', ?)",
        )
        .run(id, id, id, new Date().toISOString())
    const theme = async (host: string) => ((await (await call(host, "/test/theme")).json()) as { theme: unknown }).theme
    const choose = async (host: string, user: string, json: unknown) =>
      (await call(host, "/admin/api/settings", { method: "PATCH", user, json })).status
    expect(await choose("a.test", "ada", { version: 0, theme: "paper" })).toBe(200)
    expect(await choose("b.test", "grace", { version: 0, theme: "ink" })).toBe(200)
    expect([await theme("a.test"), await theme("b.test")]).toEqual(["paper", "ink"])
    expect(await choose("a.test", "ada", { version: 1, theme: "ink" })).toBe(200)
    expect([await theme("a.test"), await theme("b.test")]).toEqual(["ink", "ink"])
    sqlite.prepare("update cms_tenants set settings = json_set(settings, '$.theme', 'gone') where id = ?").run("b")
    sqlite.close()
    expect(await choose("b.test", "grace", { version: 1, timeZone: "UTC" })).toBe(200)
    expect([await theme("a.test"), await theme("b.test")]).toEqual(["ink", null])
    const settings = await (await call("b.test", "/admin/api/settings", { user: "grace" })).json()
    expect(settings).toMatchObject({ theme: "gone", themes: ["paper", "ink"], timeZone: "UTC" })
  })
})

test(
  "a publish builds the site's search index: its page names the hash, the file holds the entry and the browser's script fetches it",
  async () => {
    const send = (path: string, json: unknown) =>
      call("a.test", `/admin/api/c/posts${path}`, { method: "POST", user: "ada", json })
    const body = ["root", {}, ["p", {}, "sunflower"]]
    expect((await send("", { id: "found", path: "/found", data: { title: "Found" }, body })).status).toBe(201)
    expect((await send("/found/publish", { version: 1 })).status).toBe(200)
    const hash = async (host: string) => {
      const html = await (await call(host, "/", { headers: { accept: "text/html" } })).text()
      const { modules } = parse(/id="__hamur_payload"[^>]*>(.*?)<\/script>/s.exec(html)![1]!) as {
        modules: { cms: { search: { posts: string | null } } }
      }
      return modules.cms.search.posts
    }
    const until = Date.now() + 60_000
    const index = async () => {
      const path = `/_hamur/cms/search/posts.${await hash("a.test")}.json`
      const file = await call("a.test", path)
      const terms = file.status === 200 ? ((await file.json()) as { terms: string[] }).terms : []
      return { path, file, terms }
    }
    let found = await index()
    while (!found.terms.includes("sunflower") && Date.now() < until) {
      await Bun.sleep(250)
      found = await index()
    }
    const { path, file, terms } = found
    expect([file.status, file.headers.get("cache-control")]).toEqual([200, "public, max-age=31536000, immutable"])
    expect(terms).toEqual(expect.arrayContaining(["found", "sunflower"]))
    expect((await call("b.test", path)).status).toBe(404)
    const scripts = join(app.root, ".output/public/_hamur")
    const names = (await readdir(scripts, { recursive: true })).filter((name) => name.endsWith(".js"))
    const texts = await Promise.all(names.map((name) => readFile(join(scripts, name), "utf8")))
    expect(texts.some((text) => text.includes("/_hamur/cms/search/"))).toBe(true)
  },
  TIMEOUT,
)
