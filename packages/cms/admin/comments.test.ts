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
  account: false,
  collection: "posts",
  entry: "hello",
  reply: false,
  text: `Text of ${id}`,
  ...over,
})

async function mount(items: AdminComment[], count = items.length) {
  const calls: unknown[][] = []
  const opened: string[] = []
  const questions: string[] = []
  const api = createApi("/admin", async (url, init = {}) => {
    if (init.method) {
      calls.push([init.method, url, JSON.parse(String(init.body))])
      return Response.json({ deleted: 2, left: true })
    }
    calls.push(["GET", url])
    return Response.json({ items, nextCursor: null, room: { count, max: 50_000 } })
  })
  window.confirm = (question?: string) => questions.push(String(question)) > 0
  const page = commentsPage({ doc, api, base: "/admin", open: (path) => void opened.push(path) })
  doc.body.replaceChildren(page.element)
  await page.loaded
  return { calls, opened, questions }
}

test("the comments that wait are listed first, each as text with who wrote it and a link to its entry", async () => {
  const text = '<img src="x"> [label](https://b.test/)'
  const { calls, opened } = await mount([
    comment("c1", { text }),
    comment("c2", { account: true, reply: true, entry: "a b" }),
  ])
  expect(calls).toEqual([["GET", "/admin/api/comments?status=pending"]])
  const [first, second] = [...doc.body.querySelectorAll("[data-comment]")]
  expect(first!.querySelector(".cms-message")!.textContent).toBe(text)
  expect(first!.querySelectorAll("img")).toHaveLength(0)
  expect(first!.textContent).toContain("Eve guest, on posts/hello")
  expect(second!.textContent).toContain("Eve with an account, a reply on posts/a b")
  const link = second!.querySelector("a")!
  expect(link.getAttribute("href")).toBe("/admin/c/posts/a%20b")
  link.click()
  expect(opened).toEqual(["/c/posts/a%20b"])
  expect(doc.body.querySelector(".cms-room")!.textContent).toBe("2 of 50,000 comments.")
})

test("a comment is approved, and every comment of one name is deleted", async () => {
  const { calls, questions } = await mount([comment("c1")], 40_000)
  expect(doc.body.querySelector(".cms-room")!.getAttribute("role")).toBe("alert")
  const status = doc.body.querySelector<HTMLSelectElement>("[data-comment] select")!
  status.value = "approved"
  status.dispatchEvent(new window.Event("change") as unknown as Event)
  await settle()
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
