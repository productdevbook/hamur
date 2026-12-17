import { afterAll, beforeAll, expect, test } from "bun:test"
import { buildFixture, type Fixture } from "../../utils/app.ts"

let fixture: Fixture

beforeAll(async () => {
  fixture = await buildFixture("groups-react")
})

afterAll(() => fixture.close())

const HTML = { accept: "text/html" }
const SIGNED_IN = { ...HTML, cookie: "grp=ok" }
const document = (path: string, headers: Record<string, string>) => fixture.fetch(path, { headers, redirect: "manual" })
const loads = async () => (await fixture.json<{ group: number }>("/api/calls")).group

test("the group's middleware redirects an anonymous user from every child, and its load does not run", async () => {
  const before = await loads()
  for (const path of ["/settings", "/profile"]) {
    const response = await document(path, HTML)
    expect(response.status).toBe(302)
    expect(response.headers.get("location")).toBe("/login")
  }
  expect(await loads()).toBe(before)
})

test("a signed-in user gets the group layout around the page, with the group's load run once per document", async () => {
  const before = await loads()
  const response = await document("/settings", SIGNED_IN)
  const html = await response.text()
  expect(response.status).toBe(200)
  expect(html).toContain(`Group layout, loads: ${before + 1}`)
  expect(html).toContain("<h1>Settings</h1>")
  expect(await loads()).toBe(before + 1)
  await (await document("/profile", SIGNED_IN)).text()
  expect(await loads()).toBe(before + 2)
})

test("route.groups is the page's group folders and each match names the group record", async () => {
  const html = await (await document("/settings", SIGNED_IN)).text()
  expect(html).toContain("Groups: app")
  expect(html).toContain("Matched: (app):/,settings:/settings")
  expect(html).toContain("[null,[&quot;app&quot;]]")
})

test("a page outside the group has neither the layout nor the load", async () => {
  const before = await loads()
  const html = await fixture.html("/")
  expect(html).toContain("<h1>Home</h1>")
  expect(html).not.toContain("Group layout")
  expect(await loads()).toBe(before)
})

test("a group folder's _meta middleware redirects an anonymous user from every page below it and leaves / alone", async () => {
  for (const path of ["/users", "/audit", "/reports/monthly"]) {
    const response = await document(path, HTML)
    expect(response.status).toBe(302)
    expect(response.headers.get("location")).toBe("/login")
  }
  expect((await document("/", HTML)).status).toBe(200)
})

test("the folder's layout covers its pages, and a page's own meta.layout overrides it", async () => {
  for (const path of ["/users", "/reports/monthly"]) {
    const html = await (await document(path, SIGNED_IN)).text()
    expect(html).toContain("Admin layout")
    expect(html).not.toContain("Plain layout")
  }
  const audit = await (await document("/audit", SIGNED_IN)).text()
  expect(audit).toContain("Plain layout")
  expect(audit).not.toContain("Admin layout")
})

const adminLoads = async () => (await fixture.json<{ admin: number }>("/api/calls")).admin

test("meta.parents: false renders the page without its parent page, whose load does not run", async () => {
  const before = await adminLoads()
  const html = await (await document("/admin/print", SIGNED_IN)).text()
  expect(html).toContain("<h1>Print</h1>")
  expect(html).not.toContain("Admin wrapper")
  expect(await adminLoads()).toBe(before)
})

test("a sibling without meta.parents keeps the parent page, its load and its middleware", async () => {
  const anonymous = await document("/admin/stats", HTML)
  expect(anonymous.status).toBe(302)
  expect(anonymous.headers.get("location")).toBe("/login")
  const before = await adminLoads()
  const html = await (await document("/admin/stats", SIGNED_IN)).text()
  expect(html).toContain("Admin wrapper")
  expect(html).toContain("<h1>Stats</h1>")
  expect(await adminLoads()).toBe(before + 1)
})

test("meta.parents with the name of a parent keeps that one, its load and its middleware, and drops the one below it", async () => {
  expect((await document("/admin/tools/print", HTML)).status).toBe(302)
  const before = await adminLoads()
  const response = await document("/admin/tools/print", SIGNED_IN)
  const html = await response.text()
  expect(response.status).toBe(200)
  expect(html).toContain("Admin wrapper")
  expect(html).toContain("<h1>Tools print</h1>")
  expect(html).not.toContain("Tools wrapper")
  expect(await adminLoads()).toBe(before + 1)
})

test("the parent page's middleware does not guard a page with meta.parents: false", async () => {
  expect((await document("/admin/print", HTML)).status).toBe(200)
})
