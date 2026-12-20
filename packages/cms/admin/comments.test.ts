import { expect, test } from "bun:test"
import { JSDOM } from "jsdom"
import type { AdminComment } from "../src/server/comments.ts"
import { createApi } from "./api.ts"
import { commentsPage } from "./comments.ts"

const { window } = new JSDOM("<!doctype html><body></body>", { url: "https://a.test/admin/comments" })
const doc = window.document as unknown as Document
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
const comment = (id: string, over: Partial<AdminComment> = {}): AdminComment => ({
  id,
  at: "2026-12-18T12:00:00.000Z",
  status: "pending",
  name: "Eve",
  typed: true,
  collection: "posts",
  entry: "hello",
  reply: false,
  text: `Text of ${id}`,
  ...over,
})

async function mount(items: AdminComment[], pending = items.length, deleted: object = { deleted: 2, left: true }) {
  const calls: unknown[][] = []
  const opened: string[] = []
  const questions: string[] = []
  const api = createApi("/admin", async (url, init = {}) => {
    if (init.method) {
      calls.push([init.method, url, JSON.parse(String(init.body))])
      return Response.json(deleted)
    }
    calls.push(["GET", url])
    return Response.json({
      items,
      nextCursor: null,
      room: { approved: { count: 7, max: 50_000 }, pending: { count: pending, max: 5000 } },
    })
  })
  window.confirm = (question?: string) => questions.push(String(question)) > 0
  const collections = [{ name: "posts", type: "page" as const, schema: {} }]
  const page = commentsPage({ doc, api, base: "/admin", open: (path) => void opened.push(path), collections })
  doc.body.replaceChildren(page.element)
  await page.loaded
  return { calls, opened, questions }
}

test("the comments that wait are listed first, each as text with who wrote it and a link to its entry", async () => {
  const text = '<img src="x"> [label](https://b.test/)'
  const { calls, opened } = await mount([
    comment("c1", { text }),
    comment("c2", { user: "cy", typed: false, reply: true, entry: "a b" }),
    comment("c3", { user: "nan" }),
    comment("c4", { collection: "guides", entry: "start" }),
  ])
  expect(calls).toEqual([["GET", "/admin/api/comments?status=pending"]])
  const [first, second, third, fourth] = [...doc.body.querySelectorAll("[data-comment]")]
  expect(first!.querySelector(".cms-message")!.textContent).toBe(text)
  expect(first!.querySelectorAll("img")).toHaveLength(0)
  expect(first!.textContent).toContain("Eve (name typed by a guest), on posts/hello")
  expect(second!.textContent).toContain("Eve (name of the account), a reply on posts/a b")
  expect(third!.textContent).toContain("Eve (name typed by an account), on posts/hello")
  expect(fourth!.textContent).toContain("on guides/start")
  expect(fourth!.querySelector("a")).toBeNull()
  const link = second!.querySelector("a")!
  expect(link.getAttribute("href")).toBe("/admin/c/posts/a%20b")
  link.click()
  expect(opened).toEqual(["/c/posts/a%20b"])
  expect(doc.body.querySelector(".cms-room")!.textContent).toBe(
    "Shown: 7 of 50,000 comments; waiting: 4 of 5,000 comments.",
  )
})

test("a comment is approved, and every comment of one name is deleted", async () => {
  const { calls, questions } = await mount([comment("c1")], 4000)
  const room = () => doc.body.querySelector(".cms-room")!
  expect(room().getAttribute("role")).toBe("alert")
  expect(room().textContent).toContain("waiting: 4,000 of 5,000 comments. Nearly full: approve or delete some.")
  const status = doc.body.querySelector<HTMLSelectElement>("[data-comment] select")!
  status.value = "approved"
  status.dispatchEvent(new window.Event("change") as unknown as Event)
  await settle()
  expect(room().textContent).toBe("Shown: 8 of 50,000 comments; waiting: 3,999 of 5,000 comments.")
  const all = doc.body.querySelector<HTMLSelectElement>('[aria-label="Comments"]')!
  all.value = ""
  const name = doc.body.querySelector<HTMLInputElement>('[aria-label="Name"]')!
  name.value = " Eve "
  name.dispatchEvent(new window.Event("change") as unknown as Event)
  await settle()
  ;[...doc.body.querySelectorAll("button")].find(({ textContent }) => textContent === "Delete all shown")!.click()
  await settle()
  expect(questions).toEqual(['Delete every comment by "Eve" of this site for good?'])
  expect(doc.body.querySelector('[role="status"]')!.textContent).toBe("2 deleted; there are more, so delete again")
  expect(calls).toEqual([
    ["GET", "/admin/api/comments?status=pending"],
    ["PATCH", "/admin/api/comments/c1", { status: "approved" }],
    ["GET", "/admin/api/comments?name=Eve"],
    ["DELETE", "/admin/api/comments", { status: "all", name: "Eve" }],
    ["GET", "/admin/api/comments?name=Eve"],
  ])
})

test("every comment of an account is listed and deleted by its id, whatever their names", async () => {
  const { calls, questions } = await mount([comment("c1", { user: "cy", typed: false })])
  const press = async (label: string) => {
    ;[...doc.body.querySelectorAll("button")].find(({ textContent }) => textContent === label)!.click()
    await settle()
  }
  await press("Show all of this account")
  await press("Delete all shown")
  expect(questions).toEqual(['Delete every waiting comment of the account "cy" of this site for good?'])
  expect(calls.slice(1, 3)).toEqual([
    ["GET", "/admin/api/comments?status=pending&user=cy"],
    ["DELETE", "/admin/api/comments", { status: "pending", user: "cy" }],
  ])
})

test("a deleted comment leaves the count its answer gives, as one that has answers keeps its place", async () => {
  const room = { approved: { count: 7, max: 50_000 }, pending: { count: 0, max: 5000 } }
  await mount([comment("c1", { status: "approved" })], 1, { deleted: 1, room })
  const button = [...doc.body.querySelectorAll<HTMLButtonElement>("[data-comment] button")].find(
    ({ textContent }) => textContent === "Delete",
  )!
  button.click()
  await settle()
  expect(doc.body.querySelector("[data-comment]")).toBeNull()
  expect(doc.body.querySelector(".cms-room")!.textContent).toBe(
    "Shown: 7 of 50,000 comments; waiting: 0 of 5,000 comments.",
  )
})
