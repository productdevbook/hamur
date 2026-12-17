import { afterAll, beforeAll, expect, test } from "bun:test"
import { buildFixture, type Fixture } from "../../utils/app.ts"

let fixture: Fixture

beforeAll(async () => {
  fixture = await buildFixture("rewrites-react")
})

afterAll(() => fixture.close())

const HTML = { headers: { accept: "text/html" }, redirect: "manual" } as const

test("the rule /old/** → /new/** renders new/[x] at /old/a with status 200; useRoute().path is the target, useRoute().mask the URL", async () => {
  const response = await fixture.fetch("/old/a", HTML)
  expect(response.status).toBe(200)
  expect(response.headers.get("location")).toBeNull()
  const html = await response.text()
  expect(html).toContain("<h1>New a</h1>")
  expect(html).toContain("Path /new/a")
  expect(html).toContain("Mask /old/a")
})

test("/new/a answered for itself has no mask", async () => {
  const html = await fixture.html("/new/a")
  expect(html).toContain("<h1>New a</h1>")
  expect(html).toContain("Mask none")
})

test('a request step that returns rewrite("/tenant/" + host) renders the tenant page at its URL', async () => {
  const response = await fixture.fetch("/site", HTML)
  expect(response.status).toBe(200)
  const html = await response.text()
  expect(html).toContain("<h1>Tenant localhost</h1>")
  expect(html).toContain("Mask /site")
})

test('route middleware that returns rewrite("/login", { status: 401 }) on /admin keeps the URL and shows the login page', async () => {
  const response = await fixture.fetch("/admin", HTML)
  expect(response.status).toBe(401)
  expect(response.headers.get("location")).toBeNull()
  const html = await response.text()
  expect(html).toContain("<h1>Login</h1>")
  expect(html).toContain("Path /login")
  expect(html).toContain("Mask /admin")
  expect(html).not.toContain("<h1>Admin</h1>")
})

test("input maps /de/ueber-uns to /about: about renders with status 200 and the mask", async () => {
  const response = await fixture.fetch("/de/ueber-uns", HTML)
  expect(response.status).toBe(200)
  const html = await response.text()
  expect(html).toContain("<h1>About</h1>")
  expect(html).toContain("Path /about")
  expect(html).toContain("Mask /de/ueber-uns")
})

test("input keeps the query of the URL asked for", async () => {
  const html = await fixture.html("/de/ueber-uns?x=1")
  expect(html).toContain("<h1>About</h1>")
  expect(html).toContain("Mask /de/ueber-uns?x=1")
})

test("a path input leaves alone is answered for itself", async () => {
  const html = await fixture.html("/about")
  expect(html).toContain("Mask none")
})

test("Link to /tenants/acme/a renders href=/a, and /a renders the tenant page with the mask", async () => {
  expect(await fixture.html("/")).toContain('href="/a"')
  const html = await fixture.html("/a")
  expect(html).toContain("<h1>Tenant acme a</h1>")
  expect(html).toContain("Path /tenants/acme/a")
  expect(html).toContain("Mask /a")
})

test("a Link and a Form inside an island are written with output, as on the page", async () => {
  const html = await fixture.html("/note")
  expect(html).toContain('href="/a"')
  expect(html).toContain('action="/note"')
  expect(html).not.toContain('href="/tenants/')
  expect(html).not.toContain('action="/tenants/')
})

test("/tenants/acme/a asked for directly has no mask", async () => {
  expect(await fixture.html("/tenants/acme/a")).toContain("Mask none")
})

test("an input that throws answers 500", async () => {
  const response = await fixture.fetch("/boom", HTML)
  expect(response.status).toBe(500)
})

test("input maps /post/x to /craft/post/x, which renders with the mask: the redirect rule of the target is not asked", async () => {
  const response = await fixture.fetch("/post/x", HTML)
  expect(response.status).toBe(200)
  const html = await response.text()
  expect(html).toContain("<h1>Craft x</h1>")
  expect(html).toContain("Mask /post/x")
})

test("a conditional redirect answers only where its condition holds", async () => {
  const kept = await fixture.fetch("/craft/post/y", HTML)
  expect(kept.status).toBe(200)
  expect(await kept.text()).toContain("<h1>Craft y</h1>")
  const moved = await fixture.fetch("/craft/post/gone", HTML)
  expect(moved.status).toBe(307)
  expect(moved.headers.get("location")).toBe("/about")
})
