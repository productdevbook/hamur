import { expect, test } from "bun:test"
import { JSDOM } from "jsdom"
import type { AdminRow } from "../src/server/admin/entries.ts"
import { createApi, type Fetcher } from "./api.ts"
import { listPage } from "./list.ts"

const { window } = new JSDOM("<!doctype html><body></body>", { url: "https://a.test/admin/c/posts" })
const doc = window.document as unknown as Document

const row = (id: string, fields: Partial<AdminRow> = {}): AdminRow => ({
  collection: "posts",
  id,
  locale: "",
  path: `/${id}`,
  title: id.toUpperCase(),
  status: "draft",
  author: "ada",
  version: 1,
  updatedAt: "2026-01-01T00:00:00.000Z",
  publishedAt: null,
  unpublishAt: null,
  trashed: false,
  review: null,
  ...fields,
})

type Call = { method: string; url: string; body?: unknown; type?: string | null }

/** An admin API that answers from `answer`, recording each call. */
function server(answer: (call: Call) => [number, unknown] | Promise<[number, unknown]>) {
  const calls: Call[] = []
  const fetcher: Fetcher = async (url, init = {}) => {
    const headers = new Headers(init.headers)
    const call: Call = {
      method: init.method ?? "GET",
      url,
      ...(init.body === undefined ? {} : { body: JSON.parse(String(init.body)), type: headers.get("content-type") }),
    }
    calls.push(call)
    const [status, body] = await answer(call)
    return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })
  }
  return { calls, api: createApi("/admin", fetcher) }
}

function mount(answer: Parameters<typeof server>[0], timeZone?: string) {
  const { calls, api } = server(answer)
  const opened: string[] = []
  const page = listPage({
    doc,
    api,
    base: "/admin",
    collection: { name: "posts", type: "page", schema: {} },
    timeZone,
    open: (path) => void opened.push(path),
  })
  doc.body.replaceChildren(page.element)
  return { calls, opened, page }
}

test("a translation whose source changed after it is marked", async () => {
  const { page } = mount(() => [
    200,
    { items: [row("a", { outdated: true, translationOf: "b" }), row("b")], nextCursor: null },
  ])
  await page.loaded
  expect([...doc.querySelectorAll(".cms-origin")].map(({ textContent }) => textContent)).toEqual(["out of date"])
})

test("an entry of files and rows says where it is from, and a file no save has changed has no date", async () => {
  const { page } = mount(() => [
    200,
    {
      items: [
        row("intro", { version: 0, updatedAt: null, state: { state: "file" } }),
        row("next", { state: { state: "file, edited", note: "the file changed since this edit" } }),
        row("own"),
      ],
      cursor: null,
    },
  ])
  await page.loaded
  expect([...doc.body.querySelectorAll("tbody tr")].map((tr) => tr.querySelector(".cms-origin")?.textContent)).toEqual([
    "file",
    "file, edited (the file changed since this edit)",
    undefined,
  ])
  expect([...doc.body.querySelectorAll("tbody tr")].map((tr) => tr.querySelector("time") !== null)).toEqual([
    false,
    true,
    true,
  ])
})

const ids = () => [...doc.body.querySelectorAll("tbody tr")].map((tr) => (tr as HTMLElement).dataset.id)
const byText = (text: string) =>
  [...doc.body.querySelectorAll("button")].find((button) => button.textContent === text) as HTMLButtonElement
const check = (element: Element, value: boolean) =>
  element.dispatchEvent(new window.CustomEvent("checkedchange", { detail: { value } }))
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

test("the first page lists its rows; Load more reads the next page by its cursor and adds it", async () => {
  const first = Array.from({ length: 50 }, (_, index) => row(`p${index}`))
  const { calls, page } = mount((call) =>
    call.url.includes("cursor=next")
      ? [200, { items: [row("last")], nextCursor: null }]
      : [200, { items: first, nextCursor: "next" }],
  )
  await page.loaded
  expect(ids()).toHaveLength(50)
  expect(calls[0]).toEqual({ method: "GET", url: "/admin/api/c/posts?sort=updated" })
  const more = byText("Load more")
  expect(more.parentElement!.hidden).toBe(false)
  more.click()
  await settle()
  expect(calls[1]!.url).toBe("/admin/api/c/posts?sort=updated&cursor=next")
  expect(ids()).toHaveLength(51)
  expect(ids().at(-1)).toBe("last")
  expect(more.parentElement!.hidden).toBe(true)
})

test("Load more takes one press at a time, and a page asked for before a filter does not join what it found", async () => {
  const slow = Promise.withResolvers<void>()
  const { calls, page } = mount(async ({ url }) => {
    if (url.includes("status=draft")) return [200, { items: [row("found")], nextCursor: null }]
    if (!url.includes("cursor=next")) return [200, { items: [row("a")], nextCursor: "next" }]
    await slow.promise
    return [200, { items: [row("b")], nextCursor: null }]
  })
  await page.loaded
  const more = byText("Load more")
  more.focus()
  more.click()
  more.click()
  expect(calls.filter(({ url }) => url.includes("cursor=next"))).toHaveLength(1)
  expect([doc.activeElement === more, more.disabled, more.getAttribute("aria-disabled")]).toEqual([true, false, "true"])
  ;(doc.body.querySelector('[name="status"]') as HTMLSelectElement).value = "draft"
  doc.body.querySelector("form")!.dispatchEvent(new window.Event("submit", { cancelable: true }))
  await settle()
  slow.resolve()
  await settle()
  await settle()
  expect([ids(), more.hasAttribute("aria-disabled")]).toEqual([["found"], false])
})

test("the time of the last change is in the site's zone, which it names", async () => {
  const { page } = mount(() => [200, { items: [row("a")], nextCursor: null }], "Europe/Istanbul")
  await page.loaded
  expect(doc.querySelector("tbody time")!.textContent).toBe("2026-01-01 03:00 Europe/Istanbul")
})

test("the filters are the list's query: status, author, locale, title and sort; a list without rows says so", async () => {
  const { calls, page } = mount(() => [200, { items: [], nextCursor: null }])
  await page.loaded
  expect(doc.body.querySelector('[role="status"]')!.textContent).toBe("No entries match.")
  const field = (name: string) => doc.body.querySelector(`[name="${name}"]`) as HTMLInputElement
  field("status").value = "trash"
  field("author").value = "grace"
  field("locale").value = "tr"
  field("text").value = "50% off"
  field("sort").value = "published"
  doc.body.querySelector("form")!.dispatchEvent(new window.Event("submit", { cancelable: true }))
  await settle()
  expect(calls[1]!.url).toBe("/admin/api/c/posts?status=trash&author=grace&locale=tr&text=50%25+off&sort=published")
})

test("a bulk publish is one JSON write per selected entry with its version; the one that answers 409 keeps its row and message", async () => {
  const changed = "This entry changed since you opened it (version 1, now 2). Reload to see the changes."
  const { calls, page } = mount((call) => {
    if (call.method === "GET") return [200, { items: [row("a"), row("b"), row("c", { version: 4 })], nextCursor: null }]
    if (call.url.includes("/b/")) return [409, { message: changed }]
    return [200, { version: (call.body as { version: number }).version + 1, status: "published" }]
  })
  await page.loaded
  const boxes = [...doc.body.querySelectorAll("tbody hamur-checkbox")]
  check(boxes[0]!, true)
  check(boxes[1]!, true)
  check(boxes[2]!, true)
  check(boxes[2]!, false)
  await page.bulk("publish")
  expect(calls.slice(1)).toEqual([
    { method: "POST", url: "/admin/api/c/posts/a/publish", body: { version: 1 }, type: "application/json" },
    { method: "POST", url: "/admin/api/c/posts/b/publish", body: { version: 1 }, type: "application/json" },
  ])
  const rows = [...doc.body.querySelectorAll("tbody tr")] as HTMLElement[]
  expect(
    rows.map((tr) => [tr.dataset.id, tr.querySelector(".cms-status")!.textContent, "failed" in tr.dataset]),
  ).toEqual([
    ["a", "published", false],
    ["b", "draft", true],
    ["c", "draft", false],
  ])
  expect(rows[0]!.querySelector(".cms-row-message")!.textContent).toBe("Published")
  expect(rows[1]!.querySelector(".cms-row-message")!.textContent).toBe(changed)
  await page.bulk("publish")
  expect(calls.slice(3).map(({ url, body }) => [url, body])).toEqual([["/admin/api/c/posts/b/publish", { version: 1 }]])
})

test("select all picks every row; a bulk trash and unpublish send DELETE and POST with the versions they hold", async () => {
  const { calls, page } = mount((call) => {
    if (call.method === "GET")
      return [200, { items: [row("a", { status: "published", version: 3 }), row("b")], nextCursor: null }]
    return [200, { version: (call.body as { version: number }).version + 1, status: "draft" }]
  })
  await page.loaded
  check(doc.body.querySelector("thead hamur-checkbox")!, true)
  expect([...doc.body.querySelectorAll("tbody hamur-checkbox")].map((box) => box.hasAttribute("data-checked"))).toEqual(
    [true, true],
  )
  await page.bulk("unpublish")
  check(doc.body.querySelector("thead hamur-checkbox")!, true)
  await page.bulk("trash")
  expect(calls.slice(1).map(({ method, url, body }) => [method, url, body])).toEqual([
    ["POST", "/admin/api/c/posts/a/unpublish", { version: 3 }],
    ["POST", "/admin/api/c/posts/b/unpublish", { version: 1 }],
    ["DELETE", "/admin/api/c/posts/a", { version: 4 }],
    ["DELETE", "/admin/api/c/posts/b", { version: 2 }],
  ])
  expect(doc.body.querySelector("tbody .cms-row-message")!.textContent).toBe("Moved to the trash")
})

test("a title opens its entry, and New entry the editor of one not created yet", async () => {
  const { calls, opened, page } = mount(() => [200, { items: [row("a b")], nextCursor: null }])
  await page.loaded
  const link = doc.body.querySelector("tbody a") as HTMLAnchorElement
  expect(link.getAttribute("href")).toBe("/admin/c/posts/a%20b")
  link.click()
  byText("New entry").click()
  await settle()
  expect(calls).toHaveLength(1)
  expect(opened).toEqual(["/c/posts/a%20b", "/new/posts"])
})
