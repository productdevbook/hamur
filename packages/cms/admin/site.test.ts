import { expect, test } from "bun:test"
import { JSDOM } from "jsdom"
import type { AdminState } from "../src/server/admin/shell.ts"
import { mountAdmin, pageOf } from "./app.ts"

type Call = { method: string; url: string; body?: unknown }

/** The admin mounted at `path`, its API answering from `answer`. */
async function mount(
  path: string,
  answer: (call: Call) => [number, unknown],
  role: AdminState["role"] = "admin",
  collections: AdminState["collections"] = [],
) {
  const { window } = new JSDOM('<!doctype html><body><div id="admin"></div></body>', { url: `https://a.test${path}` })
  const doc = window.document as unknown as Document
  const calls: Call[] = []
  mountAdmin(doc, { base: "/admin", user: "ada", role, collections }, async (url, init = {}) => {
    const call: Call = {
      method: init.method ?? "GET",
      url,
      ...(init.body === undefined ? {} : { body: JSON.parse(String(init.body)) }),
    }
    calls.push(call)
    const [status, body] = answer(call)
    return Response.json(body, { status })
  })
  await settle()
  const click = async (label: string, within: ParentNode = doc) => {
    const found = [...within.querySelectorAll("button")].find((button) => button.textContent === label)!
    if (found.type === "submit")
      found.closest("form")!.dispatchEvent(new window.Event("submit", { cancelable: true }) as unknown as Event)
    else found.click()
    await settle()
  }
  const field = (label: string) => [...doc.querySelectorAll<HTMLInputElement>(`[aria-label="${label}"]`)]
  return { doc, calls, click, field }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 5))

test("menus and redirects are pages of the admin, linked for an admin and an editor only", async () => {
  expect(pageOf("/admin", "/admin/menus")).toEqual({ name: "menus" })
  expect(pageOf("/admin", "/admin/redirects")).toEqual({ name: "redirects" })
  expect(pageOf("/admin", "/admin/menus/x")).toEqual({ name: "missing" })
  const links = async (role: AdminState["role"]) => {
    const { doc } = await mount("/admin/none", () => [200, {}], role)
    return [...doc.querySelectorAll("nav a")].map((link) => link.textContent)
  }
  expect(await links("editor")).toEqual(["Dashboard", "Collections", "Menus", "Redirects", "Settings"])
  expect(await links("author")).toEqual(["Dashboard", "Collections", "Settings"])
})

test("a collection is linked by its label, and leaves the navigation when it is deleted", async () => {
  const shows = {
    name: "shows",
    type: "page" as const,
    singleton: false,
    schema: { type: "object", title: "Shows on" },
  }
  const { doc, click } = await mount(
    "/admin/collections",
    (call) => [200, call.method === "GET" ? { items: [{ ...shows, app: false, version: 1 }] } : { name: "shows" }],
    "admin",
    [shows],
  )
  const links = () => [...doc.querySelectorAll("nav a")].map((link) => link.textContent)
  expect(links()).toContain("Shows on")
  doc.defaultView!.confirm = () => true
  await click("Delete")
  expect(links()).not.toContain("Shows on")
})

test("the navigation follows the list of the collections page, which another admin may have changed", async () => {
  const made = (name: string) => ({ name, type: "page" as const, singleton: false, schema: { type: "object" } })
  const { doc } = await mount(
    "/admin/collections",
    (call) => [
      200,
      call.url.endsWith("/collections")
        ? { items: [{ ...made("fresh"), app: false, version: 2 }] }
        : { items: [], nextCursor: null },
    ],
    "admin",
    [made("gone")],
  )
  const links = () => [...doc.querySelectorAll<HTMLAnchorElement>("nav a")].map((link) => link.textContent)
  expect(links()).toEqual(["Dashboard", "fresh", "Collections", "Menus", "Redirects", "Settings"])
  doc.querySelectorAll<HTMLAnchorElement>("nav a")[1]!.click()
  await settle()
  expect(doc.querySelector("main")!.textContent).not.toContain("No page of the admin is here.")
})

test("the list of a collections page left meanwhile does not change the navigation", async () => {
  const made = (name: string) => ({ name, type: "page" as const, singleton: false, schema: { type: "object" } })
  const { window } = new JSDOM('<!doctype html><body><div id="admin"></div></body>', {
    url: "https://a.test/admin/collections",
  })
  const doc = window.document as unknown as Document
  const answers: Array<(name: string) => void> = []
  mountAdmin(
    doc,
    { base: "/admin", user: "ada", role: "admin", collections: [made("gone")] },
    () =>
      new Promise((resolve) =>
        answers.push((name) => resolve(Response.json({ items: [{ ...made(name), app: false, version: 1 }] }))),
      ),
  )
  const links = () => [...doc.querySelectorAll<HTMLAnchorElement>("nav a")]
  links()
    .find((link) => link.textContent === "Collections")!
    .click()
  answers[1]!("fresh")
  await settle()
  answers[0]!("gone")
  await settle()
  expect(links()[1]!.textContent).toBe("fresh")
})

test("a menu is edited as a tree and saved at its version; a refusal is shown", async () => {
  let saves = 0
  const { doc, calls, click, field } = await mount("/admin/menus", (call) => {
    if (call.method === "GET")
      return [200, { items: [{ name: "main", version: 4, items: [{ label: "Home", url: "/" }] }] }]
    return ++saves === 1 ? [200, { name: "main", version: 5 }] : [409, { message: "This menu changed" }]
  })
  await click("Add item", doc.querySelector("[data-menu] li")!)
  field("Label")[1]!.value = "A"
  field("Entry")[1]!.value = "posts/a"
  await click("Save")
  expect(calls[1]).toEqual({
    method: "PATCH",
    url: "/admin/api/menus/main",
    body: { version: 4, items: [{ label: "Home", url: "/", children: [{ label: "A", entry: "posts/a" }] }] },
  })
  await click("Save")
  expect(calls[2]!.body).toMatchObject({ version: 5 })
  expect(doc.querySelector("[data-menu] [role=status]")!.textContent).toBe("This menu changed")
})

test("a redirect is added, listed and deleted; a refusal keeps the form", async () => {
  const row = {
    from: "/a",
    to: "/b",
    status: 301,
    source: "slug",
    entry: "posts/b",
    heldBy: null,
    createdAt: "2026-01-01T00:00:00.000Z",
  }
  const refused = "/c is the path of posts/c; a redirect cannot hide it"
  const { doc, calls, click, field } = await mount("/admin/redirects", (call) => {
    if (call.method === "POST") return [409, { message: refused }]
    return [200, call.method === "GET" ? { items: [row], nextCursor: null } : { from: "/a" }]
  })
  expect([...doc.querySelectorAll("tbody td")].slice(0, 5).map((cell) => cell.textContent)).toEqual([
    "/a",
    "/b",
    "301",
    "slug",
    "",
  ])
  field("From path")[0]!.value = "/c"
  field("To path")[0]!.value = "/b"
  await click("Add redirect")
  expect(calls[1]).toEqual({
    method: "POST",
    url: "/admin/api/redirects",
    body: { from: "/c", to: "/b", status: 301 },
  })
  expect(doc.querySelector("[role=status]")!.textContent).toBe(refused)
  expect(field("From path")[0]!.value).toBe("/c")
  await click("Delete")
  expect(calls[2]).toEqual({ method: "DELETE", url: "/admin/api/redirects", body: { from: "/a" } })
  expect(doc.querySelectorAll("tbody tr")).toHaveLength(0)
})

test("a redirect that does not answer says why", async () => {
  const row = { from: "/a", to: "/b", status: 301, source: "manual", entry: null, heldBy: null, createdAt: "" }
  const items = [
    { ...row, heldBy: "posts/b" },
    { ...row, to: null, source: "slug", entry: "posts/a" },
  ]
  const { doc } = await mount("/admin/redirects", () => [200, { items, nextCursor: null }])
  expect([...doc.querySelectorAll("tbody tr")].map((line) => line.children[4]!.textContent)).toEqual([
    "inactive while posts/b is live at this path",
    "inactive: posts/a is not live",
  ])
})
