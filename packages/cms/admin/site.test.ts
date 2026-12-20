import { expect, test } from "bun:test"
import { JSDOM } from "jsdom"
import type { AdminState } from "../src/server/admin/shell.ts"
import { mountAdmin, pageOf } from "./app.ts"
import { createApi, type AdminApi } from "./api.ts"
import { exportsSection } from "./exports.ts"
import { mountInvite } from "./invite.ts"
import { mountPlatform } from "./platform.ts"
import { mountSignup } from "./signup.ts"
import { mountSites } from "./sites.ts"
import { usersPage } from "./users.ts"

type Call = { method: string; url: string; body?: unknown }

const NO_MEMBERS = { items: [], roles: [], nextCursor: null }

/** The admin mounted at `path`, its API answering from `answer`. */
async function mount(
  path: string,
  answer: (call: Call) => [number, unknown] | Promise<[number, unknown]>,
  can: AdminState["can"] = [],
  state: Partial<AdminState> = {},
) {
  const { window } = new JSDOM('<!doctype html><body><div id="admin"></div></body>', { url: `https://a.test${path}` })
  const doc = window.document as unknown as Document
  const calls: Call[] = []
  const fetcher = async (url: string, init: RequestInit = {}) => {
    const call: Call = {
      method: init.method ?? "GET",
      url,
      ...(init.body === undefined ? {} : { body: JSON.parse(String(init.body)) }),
    }
    calls.push(call)
    const [status, body] = await answer(call)
    return Response.json(body, { status })
  }
  mountAdmin(doc, { base: "/admin", user: "ada", can, collections: [], ...state }, fetcher)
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

test("menus and redirects are pages of the admin, each linked for a user who may edit it", async () => {
  expect(pageOf("/admin", "/admin/menus")).toEqual({ name: "menus" })
  expect(pageOf("/admin", "/admin/redirects")).toEqual({ name: "redirects" })
  expect(pageOf("/admin", "/admin/comments")).toEqual({ name: "comments" })
  expect(pageOf("/admin", "/admin/menus/x")).toEqual({ name: "missing" })
  const links = async (can: AdminState["can"]) => {
    const { doc } = await mount("/admin/none", () => [200, {}], can)
    return [...doc.querySelectorAll("nav a")].map((link) => link.textContent)
  }
  expect(await links(["Cms::menus", "Cms::redirects", "Cms::users"])).toEqual([
    "Dashboard",
    "Collections",
    "Menus",
    "Redirects",
    "Trash",
    "Users",
    "Settings",
  ])
  expect(await links(["Cms::redirects"])).toEqual(["Dashboard", "Collections", "Redirects", "Trash", "Settings"])
  expect(await links([])).toEqual(["Dashboard", "Collections", "Trash", "Settings"])
  expect(await links(["Cms::users", "Cms::settings"])).toContain("Audit log")
  expect(await links(["Cms::collections"])).toContain("Comments")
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
    ["Cms::collections"],
    { collections: [shows] },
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
    ["Cms::collections", "Cms::menus", "Cms::redirects"],
    { collections: [made("gone")] },
  )
  const links = () => [...doc.querySelectorAll<HTMLAnchorElement>("nav a")].map((link) => link.textContent)
  expect(links()).toEqual(["Dashboard", "fresh", "Collections", "Comments", "Menus", "Redirects", "Trash", "Settings"])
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
    { base: "/admin", user: "ada", can: ["Cms::collections"], collections: [made("gone")] },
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

test.each(["POST", "DELETE"])(
  "a list the server read before a %s of the page left behind does not undo it in the navigation",
  async (method) => {
    const made = (name: string) => ({ name, type: "page" as const, singleton: false, schema: { type: "object" } })
    const { window } = new JSDOM('<!doctype html><body><div id="admin"></div></body>', {
      url: "https://a.test/admin/collections",
    })
    const doc = window.document as unknown as Document
    window.confirm = () => true
    const asked: Array<{ method: string; answer(body: unknown): Promise<unknown> }> = []
    mountAdmin(
      doc,
      { base: "/admin", user: "ada", can: ["Cms::collections"], collections: [made("old")] },
      (_url, init) =>
        new Promise((resolve) =>
          asked.push({
            method: init?.method ?? "GET",
            answer: (body) => (resolve(Response.json(body)), settle()),
          }),
        ),
    )
    const list = (...names: string[]) => ({ items: names.map((name) => ({ ...made(name), app: false, version: 1 })) })
    const links = () => [...doc.querySelectorAll<HTMLAnchorElement>("nav a")]
    await asked[0]!.answer(list("old"))
    if (method === "POST") {
      doc.querySelector<HTMLInputElement>('[aria-label="Collection name"]')!.value = "events"
      doc.querySelector("form")!.dispatchEvent(new window.Event("submit", { cancelable: true }) as unknown as Event)
    } else [...doc.querySelectorAll("button")].find((button) => button.textContent === "Delete")!.click()
    await settle()
    links()
      .find((link) => link.textContent === "Collections")!
      .click()
    expect(asked.map((call) => call.method)).toEqual(["GET", method, "GET"])
    await asked[1]!.answer(method === "POST" ? { name: "events", version: 1 } : { name: "old" })
    await asked[2]!.answer(list("old"))
    const now = method === "POST" ? ["old", "events"] : []
    const named = () =>
      links()
        .map((link) => link.textContent)
        .filter((name) => name === "old" || name === "events")
    expect(named()).toEqual(now)
    expect(asked).toHaveLength(4)
    await asked[3]!.answer(list(...now))
    expect(named()).toEqual(now)
    expect([...doc.querySelectorAll("[data-collection]")].map((one) => one.getAttribute("data-collection"))).toEqual(
      now,
    )
  },
)

test("an entry with an edit that is not saved is left only when the member says so", async () => {
  const schema = { type: "object", properties: { title: { type: "string" } } }
  const asked: string[] = []
  const { window } = new JSDOM('<!doctype html><body><div id="admin"></div></body>', {
    url: "https://a.test/admin/new/posts",
  })
  const doc = window.document as unknown as Document
  let isLeft = false
  window.confirm = (question) => {
    asked.push(question!)
    return isLeft
  }
  mountAdmin(
    doc,
    { base: "/admin", user: "ada", can: [], collections: [{ name: "posts", type: "page", singleton: false, schema }] },
    async () => Response.json({ items: [], nextCursor: null }),
  )
  await settle()
  const isHeld = () => !window.dispatchEvent(new window.Event("beforeunload", { cancelable: true }))
  const leave = () => doc.querySelectorAll<HTMLAnchorElement>("nav a")[1]!.click()
  expect(isHeld()).toBe(false)
  const label = [...doc.querySelectorAll("label")].find((one) => one.textContent === "title")!
  const title = doc.getElementById(label.htmlFor) as HTMLInputElement
  title.value = "Mine"
  title.dispatchEvent(new window.Event("input", { bubbles: true }) as unknown as Event)
  expect(isHeld()).toBe(true)
  leave()
  expect([window.location.pathname, title.isConnected]).toEqual(["/admin/new/posts", true])
  isLeft = true
  leave()
  await settle()
  expect([window.location.pathname, title.isConnected, isHeld()]).toEqual(["/admin/c/posts", false, false])
  expect(asked).toHaveLength(2)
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

test("the focus stays with the menu item that moves, and goes to the next one, or to Add item, when one is removed", async () => {
  const items = ["A", "B"].map((label) => ({ label, url: "/" }))
  const { doc, click } = await mount("/admin/menus", () => [200, { items: [{ name: "main", version: 4, items }] }])
  const focused = () => [
    doc.activeElement!.closest("li")?.querySelector<HTMLInputElement>('[aria-label="Label"]')!.value,
    doc.activeElement!.textContent,
  ]
  const line = (at: number) => doc.querySelectorAll("[data-menu] li")[at]!
  await click("Down", line(0))
  expect(focused()).toEqual(["A", "Down"])
  await click("Up", line(1))
  expect(focused()).toEqual(["A", "Up"])
  await click("Remove", line(0))
  expect(focused()).toEqual(["B", "Remove"])
  await click("Remove", line(0))
  expect(focused()).toEqual([undefined, "Add item"])
})

test("an item for an entry the member may not read is shown without a name, and its marker is sent back", async () => {
  const items = [
    { label: "Home", url: "/" },
    { hidden: "sealed-1", children: [{ hidden: "sealed-2" }] },
  ]
  const { doc, calls, click, field } = await mount("/admin/menus", (call) =>
    call.method === "GET"
      ? [200, { items: [{ name: "main", version: 4, items }] }]
      : [200, { name: "main", version: 5 }],
  )
  expect(doc.querySelector("[data-menu]")!.textContent).toContain("An item for an entry you may not read")
  expect(field("Label")).toHaveLength(1)
  await click("Down", doc.querySelector("[data-menu] li")!)
  await click("Save")
  expect(calls[1]!.body).toEqual({ version: 4, items: [items[1], items[0]] })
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
  const refused = "/c is the path of a live entry; a redirect cannot hide it"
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

test("the users page mails an invite with its role and lists those that wait; a refusal keeps the address", async () => {
  expect(pageOf("/admin", "/admin/users")).toEqual({ name: "users" })
  const items: unknown[] = []
  let refuse = true
  const answer = (call: Call): [number, unknown] => {
    if (call.url.endsWith("/members")) return [200, NO_MEMBERS]
    if (call.method === "GET") return [200, { items }]
    if (call.method === "DELETE") return [200, { id: (items.pop() as { id: string }).id }]
    if (refuse) return [502, { message: "The invite could not be mailed; try again" }]
    items.push({ id: "ab12", ...(call.body as object), invitedBy: "ada", expiresAt: "2026-01-08T00:00:00.000Z" })
    return [201, items[0]]
  }
  const { doc, calls, click, field } = await mount("/admin/users", answer, [], { timeZone: "Asia/Tokyo" })
  field("Email")[0]!.value = "new@example.com"
  field("Role")[0]!.value = "editor"
  await click("Invite")
  expect(calls.find(({ method }) => method === "POST")).toEqual({
    method: "POST",
    url: "/admin/api/invites",
    body: { email: "new@example.com", role: "editor" },
  })
  expect(doc.querySelector("[role=status]")!.textContent).toBe("The invite could not be mailed; try again")
  expect(field("Email")[0]!.value).toBe("new@example.com")
  refuse = false
  await click("Invite")
  expect(doc.querySelector("[role=status]")!.textContent).toBe("Invited new@example.com")
  expect([...doc.querySelectorAll(".cms-invites tbody td")].slice(0, 2).map((cell) => cell.textContent)).toEqual([
    "new@example.com",
    "editor",
  ])
  expect(doc.querySelectorAll(".cms-invites tbody td")[2]!.textContent).toBe("2026-01-08 09:00 Asia/Tokyo")
  await click("Cancel")
  expect(calls).toContainEqual({ method: "DELETE", url: "/admin/api/invites/ab12", body: {} })
  expect(doc.querySelector("[role=status]")!.textContent).toBe("Cancelled the invite of new@example.com")
  expect(doc.querySelectorAll("tbody tr")).toHaveLength(0)
})

test("the users page sends one invite at a time", async () => {
  const held = Promise.withResolvers<Response>()
  const { window } = new JSDOM("<!doctype html><body></body>")
  const doc = window.document as unknown as Document
  const api = createApi("/admin", (_url, init) =>
    init?.method === "POST" ? held.promise : Promise.resolve(Response.json(NO_MEMBERS)),
  )
  const { element, loaded } = usersPage({ doc, api, base: "/admin", open: () => {} })
  await loaded
  const button = element.querySelector<HTMLButtonElement>("button[type=submit]")!
  element.querySelector("form")!.dispatchEvent(new window.Event("submit", { cancelable: true }) as unknown as Event)
  expect(button.disabled).toBe(true)
  held.resolve(Response.json({ message: "The invite could not be mailed; try again" }, { status: 502 }))
  await settle()
  expect(button.disabled).toBe(false)
})

test("the invites of an older answer never replace those of a newer one", async () => {
  const first = Promise.withResolvers<Response>()
  const row = {
    id: "ab12",
    email: "new@example.com",
    role: "author",
    invitedBy: "ada",
    expiresAt: "2026-01-08T00:00:00.000Z",
  }
  const lists = [first.promise, Promise.resolve(Response.json({ items: [row] }))]
  const { window } = new JSDOM("<!doctype html><body></body>")
  const doc = window.document as unknown as Document
  const api = createApi("/admin", (url, init) => {
    if (url.endsWith("/members")) return Promise.resolve(Response.json(NO_MEMBERS))
    return init?.method === "POST" ? Promise.resolve(Response.json(row, { status: 201 })) : lists.shift()!
  })
  const { element, loaded } = usersPage({ doc, api, base: "/admin", open: () => {} })
  element.querySelector("form")!.dispatchEvent(new window.Event("submit", { cancelable: true }) as unknown as Event)
  await settle()
  expect(element.querySelectorAll("tbody tr")).toHaveLength(1)
  first.resolve(Response.json({ items: [] }))
  await loaded
  expect(element.querySelectorAll("tbody tr")).toHaveLength(1)
})

test("the users page shows why no one can be invited in place of the form", async () => {
  const noInvites = "An invite is mailed: add mail() of @hamur/mail to use in hamur.config.ts"
  const { doc } = await mount("/admin/users", () => [200, NO_MEMBERS], [], { noInvites })
  expect(doc.querySelector("form")).toBeNull()
  expect(doc.querySelector("main")!.textContent).toContain(noInvites)
})

test("the users page lists the members, gives one another role and removes one, where the user may give and take the role", async () => {
  const joinedAt = "2026-01-01T00:00:00.000Z"
  let items = [
    { id: "u1", name: "Ada", email: "ada@example.com", role: "admin", joinedAt },
    { id: "u/2", role: "author", joinedAt },
    { id: "u3", email: "cy@example.com", role: "contributor", joinedAt },
  ]
  let refuse = true
  const { doc, calls, click } = await mount("/admin/users", ({ method, url, body }) => {
    if (url.includes("/invites")) return [200, { items: [] }]
    if (url.endsWith("?cursor=u3"))
      return [200, { items: [{ id: "u4", role: "author", joinedAt }], roles: ["author"], nextCursor: null }]
    if (method === "GET") return [200, { items, roles: ["author", "contributor"], nextCursor: "u3" }]
    if (refuse) return [409, { message: "A site needs at least one admin" }]
    items = items.flatMap((one) =>
      one.id !== "u/2" ? [one] : method === "DELETE" ? [] : [{ ...one, ...(body as { role: string }) }],
    )
    return [200, {}]
  })
  const rows = () => [...doc.querySelectorAll(".cms-members tbody tr")]
  const cells = (row: Element) => [...row.children].slice(0, 2).map((cell) => cell.textContent)
  const roleOf = (row: Element) => row.querySelector("select")!
  const status = () => doc.querySelector("[role=status]")!.textContent
  expect(rows().map(cells)).toEqual([
    ["Ada", "ada@example.com"],
    ["u/2", ""],
    ["cy@example.com", "cy@example.com"],
  ])
  expect(rows()[0]!.querySelector("select, button")).toBeNull()
  expect(rows()[0]!.children[2]!.textContent).toBe("admin")
  expect(roleOf(rows()[1]!).value).toBe("author")
  await click("Load more")
  expect(rows()).toHaveLength(4)

  const choose = async (value: string) => {
    const select = roleOf(rows()[1]!)
    select.value = value
    select.dispatchEvent(new (doc.defaultView as unknown as typeof globalThis).Event("change"))
    await settle()
  }
  await choose("contributor")
  expect(status()).toBe("A site needs at least one admin")
  expect(roleOf(rows()[1]!).value).toBe("author")
  refuse = false
  await choose("contributor")
  expect([status(), roleOf(rows()[1]!).value]).toEqual(["u/2 is now contributor", "contributor"])
  doc.defaultView!.confirm = () => false
  await click("Remove", rows()[1]!)
  doc.defaultView!.confirm = () => true
  await click("Remove", rows()[1]!)
  expect([status(), rows().length]).toEqual(["Removed u/2", 2])
  expect(calls.filter(({ url }) => url.endsWith("/invites"))).toHaveLength(4)
  expect(calls.filter(({ method }) => method !== "GET")).toEqual([
    ...Array(2).fill({ method: "PATCH", url: "/admin/api/members/u%2F2", body: { role: "contributor" } }),
    { method: "DELETE", url: "/admin/api/members/u%2F2", body: {} },
  ])
})

test("the members list is read again before Load more works, and a line whose list is not read again keeps the saved role", async () => {
  const joinedAt = "2026-01-01T00:00:00.000Z"
  const member = (id: string) => ({ id, role: "author", joinedAt })
  const roles = ["author", "contributor"]
  let items = [member("u1"), member("u2")]
  let wait = Promise.resolve()
  let reads = 200
  let refuse = false
  const { doc, calls, click } = await mount("/admin/users", async ({ method, url }) => {
    if (url.includes("/invites")) return [200, { items: [] }]
    if (method === "PATCH") return refuse ? [409, { message: "Refused" }] : [200, {}]
    if (method === "DELETE") {
      items = items.slice(0, 1)
      return [200, {}]
    }
    if (url.includes("?cursor=")) return [200, { items: [member("u3")], roles, nextCursor: null }]
    await wait
    return reads === 200 ? [200, { items, roles, nextCursor: "u2" }] : [reads, { message: "Down" }]
  })
  const rows = () => [...doc.querySelectorAll(".cms-members tbody tr")]
  doc.defaultView!.confirm = () => true
  const { promise, resolve } = Promise.withResolvers<void>()
  wait = promise
  await click("Remove", rows()[1]!)
  await click("Load more")
  resolve()
  await settle()
  expect(rows().map((row) => row.firstElementChild!.textContent)).toEqual(["u1"])
  expect(calls.filter(({ url }) => url.includes("?cursor="))).toEqual([])
  await click("Load more")
  expect(rows()).toHaveLength(2)

  reads = 500
  const select = rows()[0]!.querySelector("select")!
  const choose = async (value: string) => {
    select.value = value
    select.dispatchEvent(new (doc.defaultView as unknown as typeof globalThis).Event("change"))
    await settle()
    return [doc.querySelector("[role=status]")!.textContent, select.value, select.disabled]
  }
  refuse = true
  expect(await choose("contributor")).toEqual(["Refused", "author", false])
  refuse = false
  expect(await choose("contributor")).toEqual(["u1 is now contributor", "contributor", false])
  refuse = true
  expect(await choose("author")).toEqual(["Refused", "contributor", false])
})

test("the account menu is one link to the page of the user's sites, where the state has one", async () => {
  const href = "https://base.test/admin/sites"
  const { doc, calls } = await mount("/admin/none", () => [200, {}], [], { allSites: href })
  const last = [...doc.querySelectorAll("nav a")].at(-1)!
  expect([last.textContent, last.getAttribute("href"), calls]).toEqual(["All sites", href, []])
  const without = await mount("/admin/none", () => [200, {}])
  expect(without.doc.querySelector("nav")!.textContent).not.toContain("All sites")
})

test("the page of the user's sites opens each by a link made at the press, and the base site by a plain link", async () => {
  const { window } = new JSDOM('<!doctype html><body><div id="admin"></div></body>', {
    url: "https://base.test/admin/sites",
  })
  const doc = window.document as unknown as Document
  const gone: string[] = []
  const writes: unknown[] = []
  const url = "https://b.test/admin/handoff?token=t"
  let refuse = true
  let items = [
    { id: "b", name: "Beta", host: "b.test", role: "author" },
    { id: "base", name: "Base", host: "base.test", role: "editor" },
  ]
  const open = async () => {
    mountSites(
      doc,
      { base: "/admin", sites: true },
      async (asked, init = {}) => {
        if ((init.method ?? "GET") === "GET") return Response.json({ items })
        writes.push([init.method, asked, JSON.parse(String(init.body))])
        return refuse
          ? Response.json({ message: 'no site "b" that you may open' }, { status: 404 })
          : Response.json({ url })
      },
      (to) => gone.push(to),
    )
    await settle()
  }
  const status = () => doc.querySelector("[role=status]")!.textContent
  const press = async () => {
    doc.querySelector("button")!.click()
    await settle()
  }
  await open()
  expect([...doc.querySelectorAll("tbody tr")].map((row) => [...row.children].map((cell) => cell.textContent))).toEqual(
    [
      ["Beta", "b.test", "author", "Open this site's admin"],
      ["Base", "base.test", "editor", "Open this site's admin"],
    ],
  )
  expect(doc.querySelectorAll("button")).toHaveLength(1)
  expect(doc.querySelector("tbody a")!.getAttribute("href")).toBe("/admin")
  expect(writes).toEqual([])
  await press()
  expect([status(), gone]).toEqual(['no site "b" that you may open', []])
  refuse = false
  await press()
  expect(gone).toEqual([url])
  expect(writes).toEqual(Array(2).fill(["POST", "/admin/api/sites/b/handoff", {}]))
  items = []
  await open()
  expect(status()).toBe("You are a member of no site yet")
})

test("the navigation links the platform page for the platform role alone", async () => {
  const link = async (state: Partial<AdminState>) =>
    (await mount("/admin/none", () => [200, {}], [], state)).doc.querySelector('a[href="/admin/platform"]')
  expect(await link({})).toBeNull()
  expect((await link({ platformRole: true }))!.textContent).toBe("Platform")
})

test("the platform page shows plan, status, usage and domains of each site, changes the first two and opens no admin", async () => {
  const { window } = new JSDOM('<!doctype html><body><div id="admin"></div></body>', {
    url: "https://base.test/admin/platform",
  })
  const doc = window.document as unknown as Document
  const writes: unknown[] = []
  const site = {
    id: "a",
    name: "Alpha",
    plan: "old",
    heldTo: "free",
    status: "active",
    createdAt: "2026-01-01T00:00:00.000Z",
    domains: [
      { host: "a.test", verified: true, primary: true },
      { host: "b.test", verified: false, primary: false },
    ],
    usage: { entries: { value: 1250, limit: 5000 }, media_bytes: { value: 2_500_000 }, requests: { value: 7 } },
  }
  const made = { ...site, id: "p", name: "Pi", status: "provisioning", domains: [], usage: {} }
  mountPlatform(doc, { base: "/admin", platform: true }, async (url, init = {}) => {
    if ((init.method ?? "GET") === "GET")
      return Response.json({ items: [site, made], plans: ["free", "pro"], nextCursor: null })
    const body = JSON.parse(String(init.body)) as Record<string, string>
    writes.push([init.method, url, body])
    if (init.method === "DELETE")
      return Response.json({ id: "a", plan: "pro", status: "deleting", removesAt: "2999-01-31T00:00:00.000Z" })
    if (body.plan === "free") return Response.json({ message: "Changed" }, { status: 409 })
    return Response.json({
      id: "a",
      plan: "pro",
      status: "active",
      ...body,
      ...(body.plan ? { usage: { entries: { value: 1250, limit: 9000 } } } : {}),
      notice: "Not purged",
    })
  })
  await settle()
  const rows = () => [...doc.querySelectorAll("tbody tr")]
  const cell = (row: number, at: number) => rows()[row]!.children[at]!
  const status = () => doc.querySelector("[role=status]")!.textContent
  const plan = () => rows()[0]!.querySelector("select")!
  const choose = async (value: string) => {
    const select = plan()
    select.value = value
    select.dispatchEvent(new window.Event("change") as unknown as Event)
    await settle()
  }
  expect([0, 1, 3, 4].map((at) => cell(0, at).textContent)).toEqual([
    "Alpha (a)",
    "a.test, b.test (not verified)",
    "active",
    "Entries: 1,250 of 5,000; Media: 2.5 MB; Requests today: 7",
  ])
  expect([...cell(0, 1).querySelectorAll("a")].map((link) => [link.getAttribute("href"), link.rel])).toEqual([
    ["https://a.test", "noreferrer"],
  ])
  expect([...plan().options].map(({ value }) => value)).toEqual(["old", "free", "pro"])
  expect(rows()[1]!.querySelector("select, button")).toBeNull()
  const HELD = "not in cms.plans; held to the limits of free"
  await choose("free")
  expect([status(), plan().value]).toEqual(["Changed", "old"])
  expect(cell(0, 2).textContent).toContain(HELD)
  expect(cell(0, 4).textContent).toContain("1,250 of 5,000")
  await choose("pro")
  expect(cell(0, 2).textContent).not.toContain(HELD)
  expect(cell(0, 4).textContent).toBe("Entries: 1,250 of 9,000")
  expect([status(), plan().value]).toEqual(["Alpha is active on plan pro. Not purged", "pro"])
  window.confirm = () => true
  expect([...rows()[0]!.querySelectorAll("button")].map(({ textContent }) => textContent)).toEqual([
    "Suspend",
    "Delete",
  ])
  rows()[0]!.querySelector("button")!.click()
  await settle()
  expect(cell(0, 3).textContent).toBe("suspended")
  const press = async (label: string) => {
    const buttons = [...rows()[0]!.querySelectorAll("button")]
    buttons.find(({ textContent }) => textContent === label)!.click()
    await settle()
  }
  window.confirm = () => false
  await press("Delete")
  expect(cell(0, 3).textContent).toBe("suspended")
  window.confirm = () => true
  await press("Delete")
  expect([cell(0, 3).textContent, status()]).toEqual([
    "deleting, removed after 2999-01-31",
    "Alpha is deleted; its data is removed after 2999-01-31",
  ])
  expect([...rows()[0]!.querySelectorAll("button, select")].map(({ textContent }) => textContent)).toEqual(["Restore"])
  await press("Restore")
  expect(cell(0, 3).textContent).toBe("active")
  expect(writes).toEqual([
    ["PATCH", "/admin/api/platform/a", { plan: "free" }],
    ["PATCH", "/admin/api/platform/a", { plan: "pro" }],
    ["PATCH", "/admin/api/platform/a", { status: "suspended" }],
    ["DELETE", "/admin/api/platform/a", {}],
    ["PATCH", "/admin/api/platform/a", { status: "active" }],
  ])
})

test("the platform page removes a deleted site without an export only when that failed and its days are over", async () => {
  const { window } = new JSDOM('<!doctype html><body><div id="admin"></div></body>', {
    url: "https://base.test/admin/platform",
  })
  const doc = window.document as unknown as Document
  const past = { removesAt: "2001-01-31T00:00:00.000Z" }
  const site = (id: string, more: object) => ({
    id,
    name: id,
    plan: "free",
    status: "deleting",
    createdAt: "",
    domains: [],
    usage: {},
    ...more,
  })
  const items = [
    site("stuck", { ...past, exportFailed: true }),
    site("made", past),
    site("early", { removesAt: "2999-01-31T00:00:00.000Z", exportFailed: true }),
    site("going", { removing: true }),
  ]
  const writes: unknown[] = []
  mountPlatform(doc, { base: "/admin", platform: true }, async (url, init = {}) => {
    if ((init.method ?? "GET") === "GET") return Response.json({ items, plans: ["free"], nextCursor: null })
    writes.push([init.method, url, JSON.parse(String(init.body))])
    return Response.json({ id: "stuck", plan: "free", status: "deleting", removing: true })
  })
  await settle()
  const rows = () => [...doc.querySelectorAll("tbody tr")]
  const shown = () =>
    rows().map((row) => [
      row.children[3]!.textContent,
      [...row.querySelectorAll("button")].map(({ textContent }) => textContent),
    ])
  expect(shown()).toEqual([
    ["deleting, kept since its export failed", ["Remove without an export"]],
    ["deleting, removed after 2001-01-31", []],
    ["deleting, removed after 2999-01-31", ["Restore"]],
    ["deleting, being removed", []],
  ])
  window.confirm = () => false
  rows()[0]!.querySelector("button")!.click()
  await settle()
  expect(writes).toEqual([])
  window.confirm = () => true
  rows()[0]!.querySelector("button")!.click()
  await settle()
  expect(writes).toEqual([["DELETE", "/admin/api/platform/stuck", { withoutExport: true }]])
  expect(shown()[0]).toEqual(["deleting, being removed", []])
})

test("the platform page takes one press of Load more and one change of a site at a time", async () => {
  const { window } = new JSDOM('<!doctype html><body><div id="admin"></div></body>', {
    url: "https://base.test/admin/platform",
  })
  const doc = window.document as unknown as Document
  const calls: string[] = []
  const site = (id: string) => ({ id, name: id, plan: "free", status: "active", createdAt: "", domains: [], usage: {} })
  let reads = 200
  mountPlatform(doc, { base: "/admin", platform: true }, async (url, init = {}) => {
    const method = init.method ?? "GET"
    calls.push(`${method} ${url}`)
    if (method === "PATCH") return Response.json({ plan: "pro", status: "active" })
    if (!url.includes("?cursor=")) return Response.json({ items: [site("a")], plans: ["free", "pro"], nextCursor: "a" })
    return reads === 200
      ? Response.json({ items: [site("b")], plans: ["free", "pro"], nextCursor: null })
      : Response.json({ message: "Down" }, { status: reads })
  })
  await settle()
  const press = (label: string) =>
    [...doc.querySelectorAll("button")].find(({ textContent }) => textContent === label)!.click()
  reads = 500
  press("Load more")
  await settle()
  reads = 200
  calls.length = 0
  press("Load more")
  press("Load more")
  await settle()
  expect(calls).toEqual(["GET /admin/api/platform?cursor=a"])
  expect(doc.querySelectorAll("tbody tr")).toHaveLength(2)

  calls.length = 0
  window.confirm = () => true
  const select = doc.querySelector("tbody select") as HTMLSelectElement
  select.value = "pro"
  select.dispatchEvent(new window.Event("change") as unknown as Event)
  press("Suspend")
  await settle()
  expect(calls).toEqual(["PATCH /admin/api/platform/a"])
  const line = doc.querySelector("tbody tr")!
  expect([line.querySelector("select")!.value, line.querySelector("button")!.disabled]).toEqual(["pro", false])
})

test("the page of an invite joins by its button alone, then opens the admin; a refusal is shown", async () => {
  const { window } = new JSDOM('<!doctype html><body><div id="admin"></div></body>', {
    url: "https://a.test/admin/invite?token=t-1",
  })
  const doc = window.document as unknown as Document
  const calls: Array<[string, unknown]> = []
  const gone: string[] = []
  const answers = [Response.json({ message: "Closed" }, { status: 400 }), Response.json({ role: "author" })]
  mountInvite(
    doc,
    { base: "/admin", invite: { site: "Site A", role: "author" } },
    async (url, init) => {
      calls.push([url, JSON.parse(String(init!.body))])
      return answers.shift()!
    },
    (url) => gone.push(url),
  )
  await settle()
  expect(doc.querySelector("h1")!.textContent).toBe("Join Site A as author")
  expect(calls).toEqual([])
  const join = doc.querySelector("button")!
  join.click()
  await settle()
  expect([doc.querySelector("[role=status]")!.textContent, join.disabled, gone]).toEqual(["Closed", false, []])
  join.click()
  await settle()
  expect(calls).toEqual([
    ["/admin/api/invites/accept", { token: "t-1" }],
    ["/admin/api/invites/accept", { token: "t-1" }],
  ])
  expect(gone).toEqual(["/admin"])
})

test("the signup page sends the name and the address, says why one is refused and opens the link it is answered", async () => {
  const { window } = new JSDOM('<!doctype html><body><div id="admin"></div></body>', {
    url: "https://a.test/admin/signup",
  })
  const doc = window.document as unknown as Document
  const calls: Array<[string, unknown]> = []
  const gone: string[] = []
  const url = "https://ada.sites.example.com/admin/handoff?token=t"
  const answers = [
    Response.json({ message: "Taken" }, { status: 409 }),
    Response.json({ tenant: "ada", url, notice: "No sign-in" }, { status: 201 }),
    Response.json({ tenant: "ada", url }),
  ]
  mountSignup(
    doc,
    { base: "/admin", signup: { baseDomain: "sites.example.com" } },
    async (to, init) => {
      calls.push([to, JSON.parse(String(init!.body))])
      return answers.shift()!
    },
    (to) => gone.push(to),
  )
  expect(doc.querySelector("form")!.textContent).toContain(".sites.example.com")
  doc.querySelector<HTMLInputElement>("[name=name]")!.value = "Ada"
  doc.querySelector<HTMLInputElement>("[name=slug]")!.value = "Ada"
  const send = async () => {
    doc.querySelector("form")!.dispatchEvent(new window.Event("submit", { cancelable: true }) as unknown as Event)
    await settle()
  }
  await send()
  expect([doc.querySelector("[role=status]")!.textContent, gone]).toEqual(["Taken", []])
  expect(doc.querySelector("button")!.disabled).toBe(false)
  await send()
  expect([doc.querySelector("[role=status]")!.textContent, gone]).toEqual(["No sign-in", []])
  expect(doc.querySelector("button")!.disabled).toBe(false)
  await send()
  expect(calls).toEqual(Array(3).fill(["/admin/api/signup", { name: "Ada", slug: "ada" }]))
  expect(gone).toEqual([url])
})

test("the settings page lists the domains of a site that has them, with the record of one not verified", async () => {
  const record = { name: "_hamur.shop.com", type: "TXT", value: "hamur-verify=t" }
  let items: unknown[] = [
    { host: "a.sites.example.com", verified: true, primary: true },
    { host: "shop.com", verified: false, primary: false, record },
  ]
  let noResolver: string | undefined
  const answer = ({ method, url }: Call): [number, unknown] => {
    if (url.endsWith("/settings")) return [200, { feeds: [] }]
    if (method === "GET") return [200, { items, noResolver }]
    if (url.endsWith("/check")) {
      items = [items[0], { host: "shop.com", verified: true, primary: false, record }]
      return [200, {}]
    }
    return method === "POST" ? [422, { message: "No domain" }] : [200, {}]
  }
  const { doc, calls, click } = await mount("/admin/settings", answer, ["Cms::settings"], { domains: true })
  const rows = () => [...doc.querySelectorAll(".cms-domains > li")]
  expect(rows().map((row) => row.querySelectorAll("button").length)).toEqual([0, 2])
  expect(rows()[1]!.querySelector("code")!.textContent).toBe('_hamur.shop.com TXT "hamur-verify=t"')
  expect(rows()[1]!.textContent).toContain("Add this DNS record")
  await click("Check")
  expect(rows()[1]!.textContent).toContain("Verified")
  expect(rows()[1]!.textContent).toContain(
    "Leave this DNS record in place: once it is gone, another site that shows its own takes the domain.",
  )
  expect(rows()[0]!.textContent).not.toContain("DNS record")
  await click("Make primary")
  doc.defaultView!.confirm = () => true
  await click("Remove", rows()[1]!)
  doc.querySelector<HTMLInputElement>("[name=host]")!.value = " x "
  await click("Add domain")
  expect(doc.querySelector("main [role=status]:last-of-type")).not.toBeNull()
  expect(doc.querySelector("main")!.textContent).toContain("No domain")
  expect(calls.filter(({ method }) => method !== "GET")).toEqual([
    { method: "POST", url: "/admin/api/domains/shop.com/check", body: {} },
    { method: "PATCH", url: "/admin/api/domains/shop.com", body: { primary: true } },
    { method: "DELETE", url: "/admin/api/domains/shop.com", body: {} },
    { method: "POST", url: "/admin/api/domains", body: { host: "x" } },
  ])
  items = [items[0], { host: "shop.com", verified: false, primary: false, record, lostAt: "2026-12-18T10:00:00.000Z" }]
  const lost = await mount("/admin/settings", answer, ["Cms::settings"], { domains: true })
  expect(lost.doc.querySelector(".cms-domains")!.textContent).toContain(
    "This site lost shop.com on 2026-12-18: its DNS record was gone and another site showed its own. The site is at a.sites.example.com.",
  )
  items = [
    { host: "shop.com", verified: true, primary: true, record },
    { host: "a.sites.example.com", verified: true, primary: false },
  ]
  const first = await mount("/admin/settings", answer, ["Cms::settings"], { domains: true })
  expect([...first.doc.querySelectorAll(".cms-domains button")].map((button) => button.textContent)).toEqual([
    "Make primary",
  ])
  noResolver = "No resolver"
  const without = await mount("/admin/settings", answer, ["Cms::settings"], { domains: true })
  expect(without.doc.querySelector("main")!.textContent).toContain("No resolver")
  expect(without.doc.querySelector<HTMLFormElement>("main form")!.hidden).toBe(true)
  for (const [can, state] of [
    [["Cms::settings"], {}],
    [[], { domains: true }],
  ] as const) {
    const none = await mount("/admin/settings", answer, [...can], state)
    expect(none.calls.map(({ url }) => url)).toEqual(["/admin/api/settings"])
  }
})

test("the settings page lists the exports of the site and asks for one at a time", async () => {
  const item = {
    name: "2026-12-18T10-00-00-000Z.tar.gz",
    bytes: 2_500_000,
    createdAt: "2026-12-18T10:00:05.000Z",
    url: "/admin/api/exports/a/x",
  }
  let listed: object = { items: [item] }
  const answer = ({ method, url }: Call): [number, unknown] => {
    if (url.endsWith("/settings")) return [200, { feeds: [] }]
    if (method === "GET") return [200, listed]
    listed = { items: [item], pending: "next" }
    return [202, { name: "next" }]
  }
  const { doc, calls, click } = await mount("/admin/settings", answer, ["Cms::settings"], { exports: true })
  const lines = () => [...doc.querySelectorAll(".cms-exports > li")].map((line) => line.textContent)
  expect(lines()).toEqual(["2026-12-18 10:00 UTC 2.5 MB"])
  expect(doc.querySelector(".cms-exports a")!.getAttribute("href")).toBe(item.url)
  await click("Make an export")
  expect(doc.querySelector("main")!.textContent).toContain("An export is being made")
  await click("Make an export")
  expect(calls.filter(({ method }) => method === "POST")).toEqual([
    { method: "POST", url: "/admin/api/exports", body: {} },
  ])
  listed = { items: [item], failed: "next" }
  await click("Refresh")
  expect(doc.querySelector("main")!.textContent).toContain("The last export could not be made")
  const none = await mount("/admin/settings", answer, [], { exports: true })
  expect(none.calls.map(({ url }) => url)).toEqual(["/admin/api/settings"])
})

test("a list of exports that comes after a newer one is not shown", async () => {
  const { window } = new JSDOM("<!doctype html>", { url: "https://a.test/admin/settings" })
  const answers: Array<(listed: object) => void> = []
  const { element } = exportsSection({
    doc: window.document as unknown as Document,
    api: {
      get: () => new Promise((resolve) => answers.push((data) => resolve({ ok: true, data } as never))),
    } as unknown as AdminApi,
  })
  const press = [...element.querySelectorAll("button")].find(({ textContent }) => textContent === "Refresh")!
  press.click()
  answers[1]!({ items: [] })
  await settle()
  answers[0]!({ items: [], pending: "old" })
  await settle()
  expect(element.textContent).not.toContain("An export is being made")
})

test("a domain change whose CDN copies could not be purged says so on the settings page", async () => {
  const notice = "The CDN could not be purged"
  const record = { name: "_hamur", type: "TXT", value: "hamur-verify=t" }
  let items: unknown[] = [
    { host: "a.com", verified: true, primary: true, record },
    { host: "b.com", verified: true, primary: false, record },
    { host: "c.com", verified: false, primary: false, record },
  ]
  const answer = ({ method, url }: Call): [number, unknown] => {
    if (url.endsWith("/settings")) return [200, { feeds: [] }]
    if (method === "GET") return [200, { items }]
    if (method === "DELETE") items = items.slice(0, 1)
    return [200, { notice }]
  }
  const { doc, click } = await mount("/admin/settings", answer, ["Cms::settings"], { domains: true })
  doc.defaultView!.confirm = () => true
  const status = () => [...doc.querySelectorAll("main [role=status]")].at(-1)!.textContent
  await click("Check")
  expect(status()).toBe(`c.com is verified. ${notice}`)
  await click("Make primary")
  expect(status()).toBe(`b.com is the primary domain. ${notice}`)
  await click("Remove", doc.querySelectorAll(".cms-domains > li")[1])
  expect(status()).toBe(`Removed b.com. ${notice}`)
})

test("a domain change is followed by its own read of the list, and one that fails is said beside the change", async () => {
  const record = { name: "_hamur", type: "TXT", value: "hamur-verify=t" }
  const items = ["a.com", "b.com", "c.com"].map((host) => ({ host, verified: true, primary: host === "a.com", record }))
  let broken = false
  const answer = ({ method, url }: Call): [number, unknown] => {
    if (url.endsWith("/settings")) return [200, { feeds: [] }]
    if (method === "GET") return broken ? [503, { message: "No database" }] : [200, { items }]
    return [200, { host: "d.com" }]
  }
  const { doc, calls, click } = await mount("/admin/settings", answer, ["Cms::settings"], { domains: true })
  calls.length = 0
  const [first, second] = [...doc.querySelectorAll("button")].filter((button) => button.textContent === "Make primary")
  first!.click()
  second!.click()
  await settle()
  expect(calls.map(({ method, url }) => `${method} ${url}`)).toEqual([
    "PATCH /admin/api/domains/b.com",
    "GET /admin/api/domains",
    "PATCH /admin/api/domains/c.com",
    "GET /admin/api/domains",
  ])
  const status = () => [...doc.querySelectorAll("main [role=status]")].at(-1)!.textContent
  expect(status()).toBe("c.com is the primary domain")
  broken = true
  doc.querySelector<HTMLInputElement>("[name=host]")!.value = "D.com"
  await click("Add domain")
  expect(status()).toBe("Added d.com. The list could not be read again: No database")
})

test("the redirects take one press of Load more at a time", async () => {
  const slow = Promise.withResolvers<void>()
  const row = { to: "/b", status: 301, source: "manual", entry: null, heldBy: null, createdAt: "" }
  const { doc, calls, click } = await mount("/admin/redirects", async ({ url }) => {
    if (!url.includes("cursor=")) return [200, { items: [{ ...row, from: "/a" }], nextCursor: "next" }]
    await slow.promise
    return [200, { items: [{ ...row, from: "/c" }], nextCursor: null }]
  })
  await click("Load more")
  await click("Load more")
  slow.resolve()
  await settle()
  expect(calls.filter(({ url }) => url.includes("cursor=next"))).toHaveLength(1)
  expect(doc.querySelectorAll("tbody tr")).toHaveLength(2)
})

test("a redirect that does not answer says why", async () => {
  const row = { from: "/a", to: "/b", status: 301, source: "manual", entry: null, heldBy: null, createdAt: "" }
  const items = [
    { ...row, heldBy: "posts/b" },
    { ...row, to: null, source: "slug", entry: "posts/a" },
    { ...row, heldBy: "another entry" },
    { ...row, to: null, source: "slug" },
  ]
  const { doc } = await mount("/admin/redirects", () => [200, { items, nextCursor: null }])
  expect([...doc.querySelectorAll("tbody tr")].map((line) => line.children[4]!.textContent)).toEqual([
    "inactive while posts/b is live at this path",
    "inactive: posts/a is not live",
    "inactive while another entry is live at this path",
    "inactive: its entry is not live",
  ])
})
