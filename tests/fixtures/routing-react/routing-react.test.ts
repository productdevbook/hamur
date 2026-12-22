import { afterAll, beforeAll, expect, spyOn, test } from "bun:test"
import { buildFixture, type Fixture } from "../../utils/app.ts"
import { diagnostic } from "../../../packages/hamur/src/shared/diagnostics/index.ts"

let fixture: Fixture
let warnings: string[] = []

beforeAll(async () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    fixture = await buildFixture("routing-react")
  } finally {
    warnings = warn.mock.calls.map((call) => String(call[0]))
    warn.mockRestore()
  }
})

afterAll(() => fixture.close())

const root = (html: string) => html.match(/<div id="__hamur">([\s\S]*?)<\/div><script/)?.[1] ?? ""

test("a page without meta.layout renders inside layouts/default", async () => {
  const body = root(await fixture.html("/"))
  expect(body).toMatch(/^<div><header>Default layout<\/header><main><h1>Routing home<\/h1>/)
})

test("meta.layout names the layout the page renders in, over the route rule's appLayout", async () => {
  expect(root(await fixture.html("/admin?user=ada"))).toBe(
    "<section><header>Admin layout</header><h1>Admin page</h1></section>",
  )
})

test("meta.layout false renders the page alone", async () => {
  expect(root(await fixture.html("/bare"))).toBe("<h1>Bare page</h1>")
})

test("an unknown layout is a build warning and a 500 error page naming it", async () => {
  expect(warnings).toContain(
    "[hamur] " +
      diagnostic("HAMUR_W1190", 'Page app/pages/broken.tsx uses layout "missing", which is not in app/layouts'),
  )
  const response = await fixture.fetch("/broken")
  expect(response.status).toBe(500)
  const html = await response.text()
  expect(root(html)).toContain("Routing error page")
  expect(root(html)).toContain("Unknown layout &quot;missing&quot;")
})

test("the layout chunk is preloaded with the page", async () => {
  const html = await fixture.html("/admin?user=ada")
  const preloads = [...html.matchAll(/<link rel="modulepreload" href="([^"]+)" fetchpriority="low">/g)].map(
    (match) => match[1]!,
  )
  const manifest = await Bun.file(`${fixture.root}/.output/server/manifest.json`).json()
  for (const js of manifest.layouts.admin.js) expect(preloads).toContain(js)
  expect(preloads).not.toContain(manifest.layouts.default.js.at(-1))
})

test("an imported middleware redirect answers a Location response", async () => {
  const response = await fixture.fetch("/secret?x=1")
  expect(response.status).toBe(302)
  expect(response.headers.get("location")).toBe("/login?next=%2Fsecret%3Fx%3D1")
  expect(root(await fixture.html("/secret?user=ada"))).toContain("<h1>Secret page</h1>")
})

test("a middleware reads the session cookie through ctx.app on the document", async () => {
  const response = await fixture.fetch("/account")
  expect(response.status).toBe(302)
  expect(response.headers.get("location")).toBe("/login")
  const signedIn = await fixture.fetch("/account", { headers: { cookie: "session=1" } })
  expect(signedIn.status).toBe(200)
  expect(root(await signedIn.text())).toContain("<h1>Account page</h1>")
})

test("app/pages/_meta.ts middleware runs on every request with its own status, the catch-all's included", async () => {
  const response = await fixture.fetch("/bare?legacy=1")
  expect(response.status).toBe(301)
  expect(response.headers.get("location")).toBe("/")
  const tracked = await htmlRequest("/admin/x?track=1")
  expect(tracked.status).toBe(302)
  expect(tracked.headers.get("location")).toBe("/?tracked=1")
})

test("app/pages/_meta.ts middleware runs on a page of the second dir.pages folder and on a route of app/routes.ts", async () => {
  for (const path of ["/panel?legacy=1", "/?legacy=1"]) {
    const response = await fixture.fetch(path)
    expect(response.status, path).toBe(301)
    expect(response.headers.get("location"), path).toBe("/")
  }
  expect(root(await fixture.html("/panel"))).toContain("<h1>Admin panel</h1>")
})

test("a page's middleware [a, b] under a _meta.ts with [c] runs c, a, b in the server render", async () => {
  expect(root(await fixture.html("/order"))).toContain('<p id="trail">c,a,b</p>')
})

test("inline middleware in meta runs", async () => {
  expect((await fixture.fetch("/inline?go=1")).headers.get("location")).toBe("/bare")
  expect((await fixture.fetch("/inline")).status).toBe(200)
})

test("a middleware name in meta.middleware is a 500 naming the page and the name", async () => {
  const response = await fixture.fetch("/ghost")
  expect(response.status).toBe(500)
  expect(root(await response.text())).toContain(
    "meta.middleware of app/pages/ghost.tsx is the name &quot;ghost&quot;; import the middleware and pass the function",
  )
})

const payloadOf = (html: string) => JSON.parse(html.match(/id="__hamur_payload">(.*?)<\/script>/)![1]!)

test("a nested route renders parent then child, with the reads of both, the child's handler calling the parent's", async () => {
  const html = await fixture.html("/nested/child")
  expect(root(html)).toContain("<article><h1>Parent</h1><p>Child</p></article>")
  expect(payloadOf(html).reads).toEqual({
    nested: { nested: { parent: "P" } },
    "nested-child": { child: { child: "PC" } },
  })
})

test("a parent without an index renders alone at its own path", async () => {
  const html = await fixture.html("/nested")
  expect(root(html)).toContain("<article><h1>Parent</h1></article>")
  expect(payloadOf(html).route).toBe("nested")
})

test("parent.tsx with parent/index.tsx is a parent and its index child at one path", async () => {
  const html = await fixture.html("/shelf")
  expect(root(html)).toContain("<div><h1>Shelf</h1><p>Shelf index</p></div>")
  expect(payloadOf(html).route).toBe("shelf-index")
})

test("the error of a read answers its status with the app's error page, ready to hydrate", async () => {
  const response = await fixture.fetch("/boom")
  expect(response.status).toBe(418)
  const html = await response.text()
  expect(root(html)).toContain("Routing error page")
  expect(root(html)).toContain("418<!-- --> <!-- -->I&#x27;m a teapot")
  expect(payloadOf(html).error).toEqual({ status: 418, message: "I'm a teapot", route: "boom", url: "/boom" })
  expect(html).toMatch(/<script type="module" src="\/_hamur\/[0-9a-f]{16}\.js" fetchpriority="low"><\/script><\/body>/)
})

test("a middleware redirect back to the URL being answered is a 500 error page, not a loop; another URL still redirects", async () => {
  const response = await fixture.fetch("/loop")
  expect(response.status).toBe(500)
  expect(response.headers.get("location")).toBeNull()
  expect(root(await response.text())).toContain("Redirect loop: &quot;/loop&quot; was reached twice in one navigation")
  expect((await fixture.fetch("/loop?once=1")).headers.get("location")).toBe("/loop?done=1")
})

/** A catch-all page answers only a request that prefers HTML, as a browser's document request does. */
const htmlRequest = (path: string) => fixture.fetch(path, { headers: { accept: "text/html" } })

test("appLayout renders the wide layout for pages without meta.layout, and its chunk is preloaded", async () => {
  const html = await fixture.html("/wide/x")
  expect(root(html)).toBe("<main><header>Wide layout</header><h1>Routing catch-all</h1></main>")
  const preloads = [...html.matchAll(/<link rel="modulepreload" href="([^"]+)" fetchpriority="low">/g)].map(
    (match) => match[1]!,
  )
  const manifest = await Bun.file(`${fixture.root}/.output/server/manifest.json`).json()
  for (const js of manifest.layouts.wide.js) expect(preloads).toContain(js)
  expect(root(await fixture.html("/admin/x?user=ada"))).toBe(
    "<main><header>Wide layout</header><h1>Routing catch-all</h1></main>",
  )
})

test("app/routes.ts mounts app/screens/home.tsx at / and typegen lists it", async () => {
  expect(root(await fixture.html("/"))).toContain("<h1>Routing home</h1>")
  const types = await Bun.file(`${fixture.root}/.hamur/types/routes.d.ts`).text()
  expect(types).toContain(`    "index": {};`)
  expect(types).toContain(`    "panel": {};`)
  expect(await Bun.file(`${fixture.root}/app/pages/index.tsx`).exists()).toBe(false)
})

test("dir.pages scans both folders: a page of app/admin-pages is a route beside those of app/pages", async () => {
  expect(root(await fixture.html("/panel"))).toBe("<div><header>Default layout</header><h1>Admin panel</h1></div>")
  expect(root(await fixture.html("/bare"))).toBe("<h1>Bare page</h1>")
})

test("meta.document renders the page in app/documents/<name>.html and the page hydrates", async () => {
  const html = await fixture.html("/embed")
  expect(html).toStartWith('<!DOCTYPE html>\n<html lang="en">\n<head>\n')
  expect(html).toContain('<body class="embed">\n')
  expect(html).toMatch(/<head>\n<meta charset="utf-8"[\s\S]*<\/head>\n<body class="embed">\n<div id="__hamur">/)
  expect(root(html)).toContain("<h1>Embedded page</h1>")
  expect(payloadOf(html).route).toBe("embed")
  expect(html).toMatch(
    /<script type="module" src="\/_hamur\/[0-9a-f]{16}\.js" fetchpriority="low"><\/script>\n<\/body>\n<\/html>\n$/,
  )
  expect(await fixture.html("/bare")).toStartWith("<!DOCTYPE html><html")
})

test("an unknown meta.document is a build warning and a 500 error page naming it", async () => {
  expect(warnings).toContain(
    "[hamur] " +
      diagnostic("HAMUR_W1191", 'Page app/pages/nodocument.tsx uses document "missing", which is not in app/documents'),
  )
  const response = await fixture.fetch("/nodocument")
  expect(response.status).toBe(500)
  expect(root(await response.text())).toContain("Unknown document &quot;missing&quot;")
})
