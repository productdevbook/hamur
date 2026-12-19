import { expect, test } from "bun:test"
import { JSDOM } from "jsdom"
import { createApi } from "./api.ts"
import { editorPage } from "./editor.ts"

const { window } = new JSDOM("<!doctype html><body></body>", { url: "https://a.test/admin/c/posts/hello" })
const doc = window.document as unknown as Document
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
const byText = (text: string) =>
  [...doc.body.querySelectorAll("button")].find((button) => button.textContent === text) as HTMLButtonElement

async function mount(type: "page" | "data", share: [number, unknown], own: string | null = "/hello", separate = false) {
  const calls: Array<[string, string, unknown]> = []
  const api = createApi("/admin", async (url, init = {}) => {
    if (init.body !== undefined) calls.push([init.method!, url, JSON.parse(String(init.body))])
    const entry = { id: "hello", collection: "posts", locale: "", path: own, data: {}, body: null }
    const [status, body] = init.method
      ? share
      : [200, { entry, status: "draft", version: 1, trashed: false, page: own }]
    return Response.json(body, { status })
  })
  const page = editorPage({
    doc,
    api,
    base: "/admin",
    collection: { name: "posts", type, schema: { type: "object", properties: {} } },
    id: "hello",
    separate,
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

test("a data entry's page starts empty; the address pasted there is sent as its path and query, another site's as it is", async () => {
  const calls = await mount("data", [200, { url: "/team?signature=x" }], null)
  const page = doc.body.querySelector("#cms-entry-page") as HTMLInputElement
  expect(doc.body.querySelector('[for="cms-entry-page"]')!.textContent).toBe("Page that shows this entry")
  const sent = async (value: string) => {
    page.value = value
    byText("Share preview").click()
    await settle()
    return calls.at(-1)![2]
  }
  expect(await sent("")).toEqual({})
  expect(await sent(" https://a.test/team?page=2#ada ")).toEqual({ path: "/team?page=2" })
  expect(await sent("/team?page=2")).toEqual({ path: "/team?page=2" })
  expect(await sent("https://b.test/team")).toEqual({ path: "https://b.test/team" })
})

test("the field holds the page of a page entry, which is sent as no path, on another domain too", async () => {
  for (const own of ["/fr/hello", "https://example.fr/hello"]) {
    const calls = await mount("page", [200, { url: "/x" }], own)
    expect((doc.body.querySelector("#cms-entry-page") as HTMLInputElement).value).toBe(own)
    byText("Share preview").click()
    await settle()
    expect(calls).toEqual([["POST", "/admin/api/c/posts/hello/preview", {}]])
  }
})

test("a save that changes the path reads the entry's page again, and leaves an address pasted over it", async () => {
  let stored = "/hello"
  const api = createApi("/admin", async (_url, init = {}) => {
    if (init.method) {
      stored = (JSON.parse(String(init.body)) as { path: string }).path
      return Response.json({ version: 2 })
    }
    const entry = { id: "hello", collection: "posts", locale: "", path: stored, data: {}, body: null }
    return Response.json({ entry, status: "draft", version: 1, trashed: false, page: `/fr${stored}` })
  })
  const collection = { name: "posts", type: "page" as const, schema: { type: "object", properties: {} } }
  const editor = editorPage({ doc, api, base: "/admin", collection, id: "hello", open: () => {} })
  doc.body.replaceChildren(editor.element)
  await editor.loaded
  const field = (name: string) => doc.body.querySelector(`#cms-entry-${name}`) as HTMLInputElement
  const save = async (path: string) => {
    field("path").value = path
    byText("Save").click()
    for (let i = 0; i < 5; i++) await settle()
    return field("page").value
  }
  expect(await save("/moved")).toBe("/fr/moved")
  field("page").value = "/list"
  expect(await save("/again")).toBe("/list")
})

test("the admin deployment of a static site, which renders no page, has no Share preview", async () => {
  await mount("page", [200, {}], "/hello", true)
  expect(byText("Share preview")).toBeUndefined()
  expect(doc.body.querySelector("#cms-entry-page")).toBeNull()
  expect(byText("Publish")).toBeDefined()
})
