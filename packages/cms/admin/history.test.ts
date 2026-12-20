import { expect, test } from "bun:test"
import { JSDOM } from "jsdom"
import type { AdminState } from "../src/server/admin/shell.ts"
import { mountAdmin, pageOf } from "./app.ts"

type Call = { method: string; url: string; body?: unknown }

const settle = () => new Promise((resolve) => setTimeout(resolve, 5))

const posts = { name: "posts", type: "page" as const, singleton: false, schema: { type: "object", properties: {} } }

/** The admin mounted at `path`, its API answering from `answer` and every question confirmed. */
async function mount(path: string, answer: (call: Call) => [number, unknown], state: Partial<AdminState> = {}) {
  const { window } = new JSDOM('<!doctype html><body><div id="admin"></div></body>', { url: `https://a.test${path}` })
  const doc = window.document as unknown as Document
  const questions: string[] = []
  window.confirm = (text) => {
    questions.push(text!)
    return true
  }
  const calls: Call[] = []
  mountAdmin(doc, { base: "/admin", user: "ada", can: [], collections: [posts], ...state }, async (url, init = {}) => {
    if (url.endsWith("/presence")) return new Response(null, { status: 204 })
    const call: Call = {
      method: init.method ?? "GET",
      url: url.replace("/admin/api/", ""),
      ...(init.body === undefined ? {} : { body: JSON.parse(String(init.body)) }),
    }
    calls.push(call)
    const [status, body] = answer(call)
    return Response.json(body, { status })
  })
  await settle()
  const click = async (label: string) => {
    const found = [...doc.querySelectorAll("button")].find((button) => button.textContent === label)!
    if (found.type === "submit")
      found.closest("form")!.dispatchEvent(new window.Event("submit", { cancelable: true }) as unknown as Event)
    else found.click()
    await settle()
  }
  const rows = () =>
    [...doc.querySelectorAll("tbody tr")].map((row) => [...row.children].map((cell) => cell.textContent))
  const notice = () => doc.querySelector(".cms-notice")!.textContent
  return { doc, calls, click, rows, notice, questions }
}

const AT = "2026-01-02T03:04:05.000Z"

test("the trash, the log and the revisions of an entry are pages of the admin", () => {
  expect(pageOf("/admin", "/admin/trash")).toEqual({ name: "trash" })
  expect(pageOf("/admin", "/admin/audit")).toEqual({ name: "audit" })
  expect(pageOf("/admin", "/admin/c/posts/a%2Fb/revisions")).toEqual({
    name: "revisions",
    collection: "posts",
    id: "a/b",
  })
  expect(pageOf("/admin", "/admin/c/posts/a/other")).toEqual({ name: "missing" })
})

test("an address that is not valid percent-encoded text is a missing page, not a blank admin", async () => {
  expect(pageOf("/admin", "/admin/c/posts/%E0%A4%A")).toEqual({ name: "missing" })
  const { doc } = await mount("/admin/c/posts/%zz", () => [200, {}])
  expect(doc.querySelectorAll("nav a").length).toBeGreaterThan(0)
})

test("the times of the dashboard, the trash, the log and the revisions are in the site's zone, which they name", async () => {
  const item = {
    ...{ collection: "posts", id: "a", title: "A", status: "draft", version: 1, action: "update" },
    ...{ trashedAt: AT, updatedAt: AT, at: AT, publishedAt: null, unpublishAt: null },
    ...{ may: { restore: true, delete: true }, author: null, user: null, member: null, entry: null, detail: null },
  }
  const list = { items: [item], nextCursor: null, recent: [item], scheduled: [], review: [], searchIndex: [] }
  for (const path of ["/admin", "/admin/trash", "/admin/audit", "/admin/c/posts/a/revisions"]) {
    const { doc } = await mount(path, () => [200, { ...list, version: 1 }], { timeZone: "Asia/Tokyo" })
    expect([path, doc.querySelector("time")?.textContent]).toEqual([path, "2026-01-02 12:04 Asia/Tokyo"])
  }
})

test("the trash offers what the member may do, and an entry put back or deleted leaves the list", async () => {
  const row = (id: string, may: { restore: boolean; delete: boolean }) => ({
    collection: "posts",
    id,
    title: id.toUpperCase(),
    status: "draft",
    version: 3,
    trashedAt: AT,
    may,
  })
  const items = [
    row("a", { restore: true, delete: true }),
    row("b", { restore: false, delete: true }),
    row("c", { restore: false, delete: false }),
  ]
  const { doc, calls, click, rows, notice } = await mount("/admin/trash", ({ method, url }) =>
    method === "GET"
      ? [200, { items, nextCursor: null }]
      : url.endsWith("/restore")
        ? [200, { version: 4, status: "draft" }]
        : [409, { message: "This entry changed" }],
  )
  expect([...doc.querySelectorAll("tbody button")].map((button) => button.getAttribute("aria-label"))).toEqual([
    "Restore A",
    "Delete A for good",
    "Delete B for good",
  ])
  await click("Restore")
  expect(calls.at(-1)).toEqual({ method: "POST", url: "c/posts/a/restore", body: { version: 3 } })
  expect([rows().length, notice()]).toEqual([2, "A is back, draft"])
  await click("Delete for good")
  expect(calls.at(-1)).toEqual({ method: "POST", url: "c/posts/b/delete", body: { version: 3 } })
  expect([rows().length, notice()]).toEqual([2, "This entry changed"])
})

test("Load more pressed twice at once shows the next page once, in the trash and in the revisions", async () => {
  const entry = (version: number) => ({
    ...{ collection: "posts", id: `e${version}`, title: `E${version}`, trashedAt: AT },
    ...{ may: { restore: true, delete: true }, version, action: "update", status: "draft", author: null, at: AT },
  })
  for (const path of ["/admin/trash", "/admin/c/posts/a/revisions"]) {
    const { doc, calls, rows } = await mount(path, ({ url }) => {
      if (url === "c/posts/a") return [200, { version: 3 }]
      return [
        200,
        url.includes("cursor=")
          ? { items: [entry(1)], nextCursor: null }
          : { items: [entry(3), entry(2)], nextCursor: "next" },
      ]
    })
    const more = [...doc.querySelectorAll("button")].find((button) => button.textContent === "Load more")!
    more.click()
    more.click()
    await settle()
    expect(calls.filter(({ url }) => url.includes("cursor=next"))).toHaveLength(2)
    expect(rows()).toHaveLength(3)
  }
})

test("two revisions are compared in words, and one is restored at the version the entry has", async () => {
  let version = 2
  const revision = (number: number, more: object = {}) => ({
    version: number,
    action: "update",
    status: "draft",
    author: { id: "ada", name: "Ada" },
    at: AT,
    ...more,
  })
  const { doc, calls, click, rows, notice } = await mount("/admin/c/posts/a/revisions", ({ method, url }) => {
    if (method === "POST") return [200, { version: ++version }]
    if (url.includes("/differences"))
      return [200, { from: 1, to: 2, items: [{ label: "Title", change: "changed", before: "One", after: "Two" }] }]
    if (!url.includes("/revisions")) return [200, { version }]
    const items = [revision(2), revision(1, { action: "create" })]
    return [200, { items: version === 3 ? [revision(3, { revision: 1 }), ...items] : items, nextCursor: null }]
  })
  expect(rows().map(([number, change, , by, , act]) => [number, change, by, act])).toEqual([
    ["2", "Saved", "Ada", "current"],
    ["1", "Created", "Ada", "Restore"],
  ])
  await click("Compare")
  expect(calls.at(-1)!.url).toBe("c/posts/a/differences?from=1&to=2")
  expect(doc.querySelector(".cms-differences")!.textContent).toBe("Title · ChangedBeforeOneAfterTwo")
  await click("Restore")
  expect(calls.find(({ method }) => method === "POST")).toEqual({
    method: "POST",
    url: "c/posts/a/revisions",
    body: { version: 2, revision: 1 },
  })
  expect(notice()).toBe("Version 1 is saved as version 3")
  expect(rows()[0]!.slice(0, 2)).toEqual(["3", "Restored version 1"])
})

test("the log says who did what to which entry, and a filter asks again", async () => {
  const row = (more: object) => ({
    id: "r",
    at: AT,
    user: { id: "ada", name: "Ada", email: "ada@a.test" },
    entry: null,
    collection: null,
    media: null,
    version: null,
    detail: null,
    ...more,
  })
  const items = [
    row({ action: "delete", entry: "posts/a", version: 3, detail: { edit: true } }),
    row({ action: "publish", entry: "another entry", version: 2, user: null }),
    row({ action: "role", member: { id: "bob", name: "Bob" }, detail: { user: "bob", role: "admin" } }),
    row({ action: "menu", version: 1, detail: { name: "main", change: "create" } }),
  ]
  const { doc, calls, click, rows } = await mount("/admin/audit", () => [200, { items, nextCursor: "next" }])
  expect(rows().map((cells) => cells.slice(1))).toEqual([
    ["Ada", "Edit dropped", "posts/a", "3", ""],
    ["", "Published", "another entry", "2", ""],
    ["Ada", "Role changed", "", "", "Bob, role: admin"],
    ["Ada", "Menu", "", "1", "name: main, change: create"],
  ])
  expect([...doc.querySelectorAll("tbody a")].map((link) => link.getAttribute("href"))).toEqual(["/admin/c/posts/a"])
  doc.querySelector<HTMLInputElement>('[name="entry"]')!.value = " posts/a "
  await click("Filter")
  expect(calls.at(-1)!.url).toBe("audit?entry=posts%2Fa")
  expect(rows()).toHaveLength(4)
  await click("Load more")
  expect(calls.at(-1)!.url).toBe("audit?entry=posts%2Fa&cursor=next")
  expect(rows()).toHaveLength(8)
})

test("an edited file entry shows its difference with the file and drops the edit at its version", async () => {
  let edited = true
  const titled = { ...posts, schema: { type: "object", properties: { title: { type: "string" } } } }
  const answer = ({ method, url }: Call): [number, unknown] => {
    if (method === "DELETE") edited = false
    if (url.includes("/differences"))
      return [200, { from: "file", to: 2, items: [{ label: "Path", change: "added", after: "/a" }] }]
    const entry = { id: "a", collection: "posts", locale: "", path: "/a", data: {}, body: null }
    const state = { state: edited ? "file, edited" : "file" }
    return [200, { entry, status: "draft", version: edited ? 2 : 0, trashed: false, page: "/a", state }]
  }
  const { doc, calls, click, questions } = await mount("/admin/c/posts/a", answer, { collections: [titled] })
  const drop = () =>
    [...doc.querySelectorAll("button")].find((button) => button.textContent === "Drop the edit")!.closest("span")!
  expect(drop().hidden).toBe(false)
  await click("Show the difference with the file")
  expect(calls.at(-1)!.url).toBe("c/posts/a/differences?from=file")
  expect(doc.querySelector(".cms-differences")!.textContent).toBe("Path · AddedAfter/a")
  const label = [...doc.querySelectorAll("label")].find((one) => one.textContent === "title")!
  const title = doc.getElementById(label.htmlFor) as HTMLInputElement
  title.value = "Not saved"
  title.dispatchEvent(new doc.defaultView!.Event("input", { bubbles: true }))
  await click("Drop the edit")
  expect(questions).toEqual(["Drop the edit? The entry reads its file again, and what is not saved here is lost."])
  expect(calls.find(({ method }) => method === "DELETE")).toEqual({
    method: "DELETE",
    url: "c/posts/a/edit",
    body: { version: 2 },
  })
  expect(drop().hidden).toBe(true)
})
