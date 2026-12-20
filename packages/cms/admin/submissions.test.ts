import { expect, test } from "bun:test"
import { JSDOM } from "jsdom"
import type { FormRoom } from "../src/server/form-room.ts"
import type { Submission } from "../src/server/submissions.ts"
import { createApi } from "./api.ts"
import { submissionsPage } from "./submissions.ts"

const { window } = new JSDOM("<!doctype html><body></body>", { url: "https://a.test/admin/c/contact" })
const doc = window.document as unknown as Document
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
const collection = {
  name: "contact",
  type: "data" as const,
  schema: {
    type: "object",
    title: "Contact",
    "x-hamur-cms": "form",
    properties: { message: { type: "string", title: "Message" }, news: { type: "boolean" } },
  },
}
const message = (id: string, over: Partial<Submission> = {}): Submission => ({
  id,
  at: "2026-12-18T12:00:00.000Z",
  status: "new",
  data: { message: `Text of ${id}` },
  ...over,
})

const roomOf = (form: number, site = form): FormRoom => ({
  form: { count: form, max: 10_000 },
  site: { count: site, max: 50_000 },
})

async function mount(
  pages: Array<{ items: Submission[]; nextCursor: string | null }>,
  refuse?: string,
  room: FormRoom = roomOf(3),
) {
  const calls: Array<[method: string, url: string, body?: unknown]> = []
  const api = createApi("/admin", async (url, init = {}) => {
    if (!init.method) {
      calls.push(["GET", url])
      return Response.json({ ...(pages.shift() ?? { items: [], nextCursor: null }), room })
    }
    calls.push([init.method, url, JSON.parse(String(init.body))])
    return refuse === undefined ? Response.json({ deleted: 2 }) : Response.json({ message: refuse }, { status: 404 })
  })
  window.confirm = () => true
  const page = submissionsPage({ doc, api, base: "/admin", open: () => {}, collection })
  doc.body.replaceChildren(page.element)
  await page.loaded
  return calls
}
const press = async (label: string) => {
  ;[...doc.body.querySelectorAll("button")].find(({ textContent }) => textContent === label)!.click()
  await settle()
}
const choose = async (select: HTMLSelectElement, value: string) => {
  select.value = value
  select.dispatchEvent(new window.Event("change") as unknown as Event)
  await settle()
}
const shown = () => [...doc.body.querySelectorAll<HTMLElement>("[data-message]")].map((one) => one.dataset.message)

test("what a visitor wrote is shown as text, with the labels of the form and the name of a field it no longer has", async () => {
  const data = { message: '<img src="x"><a href="https://b.test">Hi</a>\nthere', news: true, old: "https://b.test" }
  await mount([{ items: [message("m1", { data })], nextCursor: null }])
  expect(doc.body.querySelector("h1")!.textContent).toBe("Contact")
  expect([...doc.body.querySelectorAll("dt, dd")].map(({ textContent }) => textContent)).toEqual([
    "Message",
    data.message,
    "news",
    "Yes",
    "old",
    "https://b.test",
  ])
  expect(doc.body.querySelectorAll("a, img")).toHaveLength(0)
})

test("messages are read 50 at a time, marked, and deleted one by one or all of a status", async () => {
  const calls = await mount([
    { items: [message("m1"), message("m2")], nextCursor: "next" },
    { items: [message("m3")], nextCursor: null },
  ])
  await press("Load more")
  expect(shown()).toEqual(["m1", "m2", "m3"])
  await choose(doc.body.querySelector<HTMLSelectElement>('[data-message="m2"] select')!, "spam")
  await press("Delete")
  expect(shown()).toEqual(["m2", "m3"])
  await choose(doc.body.querySelector<HTMLSelectElement>('[aria-label="Messages"]')!, "spam")
  expect(doc.body.textContent).toContain("No messages")
  await press("Delete all shown")
  expect(doc.body.querySelector('[role="status"]')!.textContent).toBe("2 deleted")
  expect(calls).toEqual([
    ["GET", "/admin/api/forms/contact"],
    ["GET", "/admin/api/forms/contact?cursor=next"],
    ["PATCH", "/admin/api/forms/contact/m2", { status: "spam" }],
    ["DELETE", "/admin/api/forms/contact/m1", {}],
    ["GET", "/admin/api/forms/contact?status=spam"],
    ["DELETE", "/admin/api/forms/contact", { status: "spam" }],
    ["GET", "/admin/api/forms/contact?status=spam"],
  ])
})

test("the page says how full the form is, warns from 80 % of it or of the site, and counts a message deleted", async () => {
  const room = () => {
    const element = doc.body.querySelector(".cms-room")!
    return [element.textContent, element.getAttribute("role")]
  }
  await mount([], undefined, roomOf(7999))
  expect(room()).toEqual(["7,999 of 10,000 messages.", null])
  await mount([{ items: [message("m1")], nextCursor: null }], undefined, roomOf(8000))
  const nearly = "Nearly full: delete messages you do not need, such as every one marked as spam."
  expect(room()).toEqual([`8,000 of 10,000 messages. ${nearly}`, "alert"])
  await press("Delete")
  expect(room()).toEqual(["7,999 of 10,000 messages.", null])
  await mount([], undefined, roomOf(10, 40_000))
  expect(room()).toEqual([
    `10 of 10,000 messages; all forms of the site: 40,000 of 50,000 messages. ${nearly}`,
    "alert",
  ])
  await mount([], undefined, roomOf(10_000))
  expect(room()).toEqual(["10,000 of 10,000 messages. Full: no new message is taken until you delete some.", "alert"])
})

/** The page with `m1` and more to load, whose next requests wait until `answer` lets one go, the oldest by default; the second read holds `m2`. */
async function mountSlow() {
  const waiting: Array<() => void> = []
  const calls: string[] = []
  let isSlow = false
  const api = createApi("/admin", async (url, init = {}) => {
    const call = `${init.method ?? "GET"} ${url.slice("/admin/api/forms/contact".length)}`
    if (!isSlow) return Response.json({ items: [message("m1")], nextCursor: "next", room: roomOf(2) })
    const items = [message(calls.push(call) === 1 ? "m1" : "m2")]
    await new Promise<void>((resolve) => waiting.push(resolve))
    return Response.json({ items, nextCursor: null, room: roomOf(2) })
  })
  window.confirm = () => true
  const page = submissionsPage({ doc, api, base: "/admin", open: () => {}, collection })
  doc.body.replaceChildren(page.element)
  await page.loaded
  isSlow = true
  const answer = async (at = 0) => {
    waiting.splice(at, 1)[0]!()
    await settle()
  }
  return { calls, answer }
}
const filter = () => doc.body.querySelector<HTMLSelectElement>('[aria-label="Messages"]')!

test("the status of a message cannot change again while a change is saved", async () => {
  const { calls, answer } = await mountSlow()
  const select = doc.body.querySelector<HTMLSelectElement>('[data-message="m1"] select')!
  await choose(select, "spam")
  expect([calls, select.disabled]).toEqual([["PATCH /m1"], true])
  await answer()
  expect([select.value, select.disabled]).toEqual(["spam", false])
})

test("another filter starts at its first page", async () => {
  const { answer } = await mountSlow()
  const more = [...doc.body.querySelectorAll("button")]
    .find(({ textContent }) => textContent === "Load more")!
    .closest<HTMLElement>("hamur-button")!
  expect(more.hidden).toBe(false)
  await choose(filter(), "spam")
  expect(more.hidden).toBe(true)
  await answer()
  expect(more.hidden).toBe(true)
})

test("a status saved after another list was read is read again", async () => {
  const { calls, answer } = await mountSlow()
  await choose(doc.body.querySelector<HTMLSelectElement>('[data-message="m1"] select')!, "done")
  await choose(filter(), "new")
  await answer(1)
  expect(calls).toEqual(["PATCH /m1", "GET ?status=new"])
  await answer()
  expect(calls).toEqual(["PATCH /m1", "GET ?status=new", "GET ?status=new"])
  await answer()
  expect(shown()).toEqual(["m2"])
})

test("a list read before a message was deleted does not bring it back", async () => {
  const { calls, answer } = await mountSlow()
  await choose(filter(), "new")
  await press("Delete")
  expect(calls).toEqual(["GET ?status=new", "DELETE /m1"])
  await answer(1)
  expect(calls.at(-1)).toBe("GET ?status=new")
  await answer()
  expect(shown()).toEqual([])
  await answer()
  expect(shown()).toEqual(["m2"])
})

test("a status that is not saved goes back to the one the message has", async () => {
  await mount([{ items: [message("m1")], nextCursor: null }], "This message is not there any more")
  const select = doc.body.querySelector<HTMLSelectElement>('[data-message="m1"] select')!
  await choose(select, "done")
  expect(select.value).toBe("new")
  expect(doc.body.querySelector('[role="status"]')!.textContent).toBe("This message is not there any more")
})
