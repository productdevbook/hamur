import { expect, test } from "bun:test"
import { JSDOM } from "jsdom"
import { createApi } from "./api.ts"
import { editorPage } from "./editor.ts"

const { window } = new JSDOM("<!doctype html><body></body>", { url: "https://a.test/admin/c/posts/hello" })
const doc = window.document as unknown as Document
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
const byText = (text: string) =>
  [...doc.body.querySelectorAll("button")].find((button) => button.textContent === text) as HTMLButtonElement

async function mount(type: "page" | "data", share: [number, unknown]) {
  const calls: Array<[string, string, unknown]> = []
  const api = createApi("/admin", async (url, init = {}) => {
    if (init.body !== undefined) calls.push([init.method!, url, JSON.parse(String(init.body))])
    const entry = { id: "hello", collection: "posts", locale: "", path: "/hello", data: {}, body: null }
    const [status, body] = init.method ? share : [200, { entry, status: "draft", version: 1, trashed: false }]
    return Response.json(body, { status })
  })
  const page = editorPage({
    doc,
    api,
    base: "/admin",
    collection: { name: "posts", type, schema: { type: "object", properties: {} } },
    id: "hello",
    open: () => {},
  })
  doc.body.replaceChildren(page.element)
  await page.loaded
  return calls
}

test("Share preview shows the link as a URL of the site; a refusal shows its message", async () => {
  const calls = await mount("page", [200, { url: "/hello?expires=1&signature=x" }])
  byText("Share preview").click()
  await settle()
  expect(calls).toEqual([["POST", "/admin/api/c/posts/hello/preview", {}]])
  const link = doc.body.querySelector(".cms-notice a") as HTMLAnchorElement
  expect([link.getAttribute("href"), link.textContent]).toEqual([
    "https://a.test/hello?expires=1&signature=x",
    "https://a.test/hello?expires=1&signature=x",
  ])
  await mount("page", [404, { message: "gone" }])
  byText("Share preview").click()
  await settle()
  expect(doc.body.querySelector(".cms-notice")!.textContent).toBe("gone")
})

test("an entry of a data collection has no page, so no Share preview", async () => {
  await mount("data", [200, {}])
  expect(byText("Share preview")).toBeUndefined()
  expect(byText("Save")).toBeDefined()
})
