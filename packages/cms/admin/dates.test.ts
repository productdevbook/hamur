import { expect, test } from "bun:test"
import { JSDOM } from "jsdom"
import type { AdminEntry } from "../src/server/admin/entries.ts"
import { createApi } from "./api.ts"
import { momentField, shownZone } from "./dates.ts"
import { editorPage } from "./editor.ts"
import { datesText } from "./list.ts"

const { window } = new JSDOM("<!doctype html><body></body>", { url: "https://a.test/admin/c/posts/hello" })
const doc = window.document as unknown as Document
const BERLIN = "Europe/Berlin"

const settled = async () => {
  for (let i = 0; i < 10; i++) await new Promise((resolve) => setTimeout(resolve, 0))
}
const pick = (native: HTMLInputElement, wall: string) => {
  native.value = wall
  native.dispatchEvent(new window.Event("input", { bubbles: true }) as unknown as Event)
}

test("a time the clocks skip is refused in its field, and of one they show twice the field asks which", () => {
  const field = momentField(doc, "at", "Publish at", BERLIN)
  const which = field.element.querySelector("select")!
  expect(field.element.querySelector("label")!.textContent).toBe("Publish at (Europe/Berlin)")
  expect([field.read(), which.hidden]).toEqual([null, true])
  pick(field.native, "2026-03-29T02:30")
  expect(field.read()).toBeUndefined()
  expect(field.element.querySelector(".cms-error")!.textContent).toBe(
    "The clocks of Europe/Berlin skip this time; pick another",
  )
  pick(field.native, "2026-10-25T02:30")
  expect([which.hidden, field.element.querySelector(".cms-error")]).toEqual([false, null])
  expect([...which.options].map(({ textContent }) => textContent)).toEqual([
    "The first time the clocks show it (UTC+02:00)",
    "The second time the clocks show it (UTC+01:00)",
  ])
  expect(field.read()!.toISOString()).toBe("2026-10-25T00:30:00.000Z")
  which.value = "1"
  expect(field.read()!.toISOString()).toBe("2026-10-25T01:30:00.000Z")
})

test("a stored time is read back to the millisecond, the second of two too, until another is picked", () => {
  const field = momentField(doc, "at", "Publish at", BERLIN)
  const stored = new Date("2026-10-25T01:30:12.345Z")
  field.set(stored)
  expect([field.native.value, field.element.querySelector("select")!.value]).toEqual(["2026-10-25T02:30", "1"])
  expect([field.read(), field.isChanged()]).toEqual([stored, false])
  field.element.querySelector("select")!.value = "0"
  expect([field.read()!.toISOString(), field.isChanged()]).toEqual(["2026-10-25T00:30:00.000Z", true])
  pick(field.native, "")
  expect(field.read()).toBeNull()
})

test("a zone this browser does not know is UTC", () => {
  expect([shownZone(BERLIN), shownZone("Mars/Base"), shownZone(undefined)]).toEqual([BERLIN, "UTC", "UTC"])
})

test("a row says when it comes and goes, or where its review is", () => {
  const row = { status: "draft", publishedAt: null, unpublishAt: null, review: null } as const
  const [publishedAt, unpublishAt] = ["2026-01-15T08:30:00.000Z", "2026-07-15T08:30:00.000Z"]
  expect(datesText(row, BERLIN)).toBe("")
  expect(datesText({ ...row, review: "requested" }, BERLIN)).toBe("waits for review")
  expect(datesText({ ...row, status: "scheduled", publishedAt, unpublishAt }, BERLIN)).toBe(
    "at 2026-01-15 09:30 Europe/Berlin, until 2026-07-15 10:30 Europe/Berlin",
  )
  expect(datesText({ ...row, status: "published", publishedAt, unpublishAt }, BERLIN)).toBe(
    "until 2026-07-15 10:30 Europe/Berlin",
  )
})

/** The editor of an entry, with the writes it sends, each answered by `answer`. */
async function editor(fields: Partial<AdminEntry>, answer: Record<string, unknown>) {
  const sent: Array<[string, unknown]> = []
  let shown: Partial<AdminEntry> | undefined = fields
  const api = createApi("/admin", async (url, init = {}) => {
    if (init.method) {
      sent.push([url.split("/").at(-1)!, JSON.parse(String(init.body))])
      return Response.json(answer)
    }
    if (!shown) return Response.json({ message: "down" }, { status: 500 })
    const entry = { id: "hello", collection: "posts", locale: "", path: "/hello", data: {}, body: null }
    return Response.json({ entry, status: "draft", version: 1, trashed: false, page: null, ...shown })
  })
  const collection = {
    name: "posts",
    type: "data" as const,
    schema: { type: "object", properties: { title: { type: "string" } } },
  }
  const page = editorPage({ doc, api, base: "/admin", collection, id: "hello", timeZone: BERLIN, open: () => {} })
  doc.body.replaceChildren(page.element)
  await page.loaded
  const button = (name: string) =>
    [...doc.body.querySelectorAll("button")].find((one) => one.textContent === name) as HTMLButtonElement
  const shows = (name: string) => button(name).closest("[hidden]") === null
  return {
    sent,
    shows,
    isDirty: page.isDirty,
    next: (then: Partial<AdminEntry> | undefined) => void (shown = then),
    press: async (name: string) => {
      button(name).click()
      await settled()
      return doc.body.querySelector(".cms-notice")!.textContent
    },
    input: (id: string) => doc.getElementById(`cms-entry-${id}`) as HTMLInputElement,
    review: () => doc.body.querySelector(".cms-review")!.textContent,
  }
}

const EDITOR = { publish: true, schedule: true }

test("the dates picked are sent as moments of the site's zone; a time the clocks skip sends nothing", async () => {
  const page = await editor({ may: EDITOR, review: null }, { version: 2, status: "scheduled" })
  pick(page.input("at"), "2999-01-15T09:30")
  pick(page.input("until"), "2026-03-29T02:30")
  expect(await page.press("Publish")).toBe("Not sent. A date cannot be read")
  expect(page.sent).toEqual([])
  pick(page.input("until"), "2999-07-15T09:30")
  expect(await page.press("Publish")).toBe("Scheduled")
  expect(page.sent).toEqual([
    ["publish", { version: 1, at: "2999-01-15T08:30:00.000Z", until: "2999-07-15T07:30:00.000Z" }],
  ])
  expect([page.shows("Publish"), page.shows("Save dates")]).toEqual([false, true])
})

test("Save dates sends the dates that changed alone, and the publish time of a public entry cannot change", async () => {
  const dates = { publishedAt: "2999-01-15T08:30:00.000Z", unpublishAt: "2999-07-15T07:30:00.000Z" }
  const scheduled = await editor({ status: "scheduled", ...dates, may: EDITOR }, { version: 2, status: "scheduled" })
  expect(scheduled.input("at").value).toBe("2999-01-15T09:30")
  expect(await scheduled.press("Save dates")).toBe("No date has changed")
  pick(scheduled.input("at"), "2999-01-16T09:30")
  expect(await scheduled.press("Save dates")).toBe("Dates saved")
  pick(scheduled.input("at"), "")
  expect(await scheduled.press("Save dates")).toStartWith("A scheduled entry needs a publish time")
  expect(scheduled.sent).toEqual([["schedule", { version: 1, at: "2999-01-16T08:30:00.000Z" }]])
  const live = await editor({ status: "published", ...dates, may: EDITOR }, { version: 2, status: "published" })
  expect(live.input("at").disabled).toBe(true)
  pick(live.input("until"), "")
  await live.press("Save dates")
  expect(live.sent).toEqual([["schedule", { version: 1, until: null }]])
})

test("nothing is published, scheduled or sent for a review while something typed is not saved; a date alone is sent", async () => {
  const typeTitle = () => pick(doc.querySelector('[data-cms-field="title"] input') as HTMLInputElement, "New")
  const draft = await editor({ may: EDITOR, review: null }, { version: 2 })
  typeTitle()
  expect(await draft.press("Publish")).toBe("Save the entry first; what is saved is published")
  pick(draft.input("at"), "2999-01-15T09:30")
  expect(await draft.press("Publish")).toBe("Save the entry first; what is saved is published")
  expect(draft.sent).toEqual([])
  expect(await draft.press("Save")).toBe("Saved")
  expect(await draft.press("Publish")).toBe("Scheduled")
  expect(draft.sent.map(([action]) => action)).toEqual(["hello", "publish"])

  const dates = { publishedAt: "2999-01-15T08:30:00.000Z", unpublishAt: null }
  const scheduled = await editor({ status: "scheduled", ...dates, may: EDITOR }, { version: 2 })
  typeTitle()
  pick(scheduled.input("at"), "2999-01-16T09:30")
  expect(await scheduled.press("Save dates")).toBe("Save the entry first; what is saved is published")
  const own = await editor({ may: { publish: false, schedule: false }, review: null }, { version: 2 })
  typeTitle()
  expect(await own.press("Ask for review")).toBe("Save the entry first; what is saved is reviewed")
  expect([scheduled.sent, own.sent]).toEqual([[], []])
})

test("who may not publish asks for a review; who may sends it back with a note or publishes", async () => {
  const at = "2026-01-15T08:30:00.000Z"
  const own = await editor(
    { may: { publish: false, schedule: false }, review: null },
    { version: 2, review: "requested" },
  )
  expect(["Publish", "Ask for review", "Send back"].map(own.shows)).toEqual([false, true, false])
  const requested = { state: "requested", by: { id: "dee" }, at } as const
  own.next({ may: { publish: false, schedule: false }, review: requested })
  expect(await own.press("Ask for review")).toBe("Asked for review")
  expect(own.sent).toEqual([["review", { version: 1, review: "requested" }]])
  expect([own.review(), own.shows("Ask for review")]).toEqual(["Waits for review, asked by dee", false])

  const theirs = await editor({ may: EDITOR, review: requested }, { version: 2, review: "changes" })
  expect(["Publish", "Ask for review", "Send back"].map(theirs.shows)).toEqual([true, false, true])
  expect(await theirs.press("Send back")).toBe("Write what to change first")
  theirs.input("note").value = " Shorter "
  theirs.next({ may: EDITOR, review: { state: "changes", by: { id: "bob", name: "Bob" }, at, note: "Shorter" } })
  expect(await theirs.press("Send back")).toBe("Sent back")
  expect(theirs.sent).toEqual([["review", { version: 1, review: "changes", note: "Shorter" }]])
  expect([theirs.review(), theirs.shows("Send back")]).toEqual(["Sent back by Bob: Shorter", false])
})

test("the publish time of a public entry cannot change, nor which of two it is", async () => {
  const publishedAt = "2026-10-25T01:30:00.000Z"
  const page = await editor({ status: "published", publishedAt, unpublishAt: null, may: EDITOR }, {})
  const which = page.input("at").closest(".cms-field")!.querySelector("select")!
  expect([which.hidden, which.disabled, page.input("until").disabled]).toEqual([false, true, false])
})

test("the dates and the note cannot change while a write that sends them is answered", async () => {
  const page = await editor({ may: EDITOR, review: null }, { version: 2, status: "scheduled" })
  const isHeld = () => ["at", "until", "note"].map((id) => page.input(id).closest("[inert]") !== null)
  pick(page.input("at"), "2999-01-15T09:30")
  const pressed = page.press("Publish")
  expect(isHeld()).toEqual([true, true, true])
  expect(await pressed).toBe("Scheduled")
  expect([isHeld(), page.input("at").value]).toEqual([[false, false, false], "2999-01-15T09:30"])
})

test("a review that is stored shows as stored when the entry cannot be read again", async () => {
  const own = await editor({ may: { publish: false, schedule: false }, review: null }, { version: 2 })
  own.next(undefined)
  await own.press("Ask for review")
  expect([own.review(), own.shows("Ask for review")]).toEqual(["Waits for review", false])
  const review = { state: "requested", by: { id: "dee" }, at: null } as const
  const theirs = await editor({ may: EDITOR, review }, { version: 2 })
  theirs.input("note").value = "Shorter"
  theirs.next(undefined)
  await theirs.press("Send back")
  expect([theirs.review(), theirs.shows("Send back")]).toEqual(["Sent back: Shorter", false])
})

test("a date or a note that is not sent is lost by leaving, and a save of the entry does not send it", async () => {
  const review = { state: "requested", by: { id: "dee" }, at: null } as const
  const page = await editor({ may: EDITOR, review }, { version: 2 })
  expect(page.isDirty()).toBe(false)
  page.input("note").value = "Shorter"
  expect(page.isDirty()).toBe(true)
  page.input("note").value = ""
  pick(page.input("until"), "2999-01-15T09:30")
  expect(await page.press("Save")).toBe("Saved")
  expect(page.isDirty()).toBe(true)
  pick(page.input("until"), "")
  expect(page.isDirty()).toBe(false)
})
