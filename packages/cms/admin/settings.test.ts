import { expect, test } from "bun:test"
import { JSDOM } from "jsdom"
import type { AdminRole } from "../src/server/admin/types.ts"
import { createApi } from "./api.ts"
import { pageOf } from "./app.ts"
import { settingsPage } from "./settings.ts"

const { window } = new JSDOM("<!doctype html><body></body>", { url: "https://a.test/admin/settings" })
const doc = window.document as unknown as Document
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
const all = <T extends Element>(selector: string) => [...doc.body.querySelectorAll(selector)] as T[]
const press = (text: string, at = 0) => {
  all<HTMLButtonElement>("button")
    .filter((native) => native.textContent === text)
    [at]!.click()
}

async function mount(feeds: unknown[], role: AdminRole = "admin", refuse?: string, webhooks?: unknown[]) {
  const writes: Array<{ method: string; url: string; type: string | null; body: unknown }> = []
  const api = createApi("/admin", async (url, init = {}) => {
    if (!init.method) return Response.json({ feeds, webhooks })
    const body = JSON.parse(String(init.body)) as unknown
    writes.push({ method: init.method, url, type: new Headers(init.headers).get("content-type"), body })
    return refuse === undefined ? Response.json(body) : Response.json({ message: refuse }, { status: 422 })
  })
  const collections = [
    { name: "posts", type: "page" as const, schema: {} },
    { name: "news", type: "page" as const, schema: { title: "The news" } },
    { name: "authors", type: "data" as const, schema: {} },
  ]
  const page = settingsPage({ doc, api, role, collections })
  doc.body.replaceChildren(page.element)
  await page.loaded
  return writes
}

test("/settings is the settings page", () => {
  expect(pageOf("/admin", "/admin/settings")).toEqual({ name: "settings" })
  expect(pageOf("/admin", "/admin/settings/x")).toEqual({ name: "missing" })
})

test("each feed is a row with the page collections; a save sends every feed as JSON and an empty field is left out", async () => {
  const writes = await mount([{ path: "/feed.xml", collections: ["posts"], limit: 5 }])
  const select = all<HTMLSelectElement>("li select[multiple]")[0]!
  expect([...select.options].map(({ textContent }) => textContent)).toEqual(["posts", "The news"])
  press("Add feed")
  const row = all<HTMLElement>("li").at(-1)!
  row.querySelector("input")!.value = "/news.xml"
  ;(row.querySelector("select[multiple]") as HTMLSelectElement).options[1]!.selected = true
  press("Save")
  await settle()
  expect(writes).toEqual([
    {
      method: "PATCH",
      url: "/admin/api/settings",
      type: "application/json",
      body: {
        feeds: [
          { path: "/feed.xml", collections: ["posts"], limit: 5 },
          { path: "/news.xml", collections: ["news"] },
        ],
      },
    },
  ])
  expect(all('[role="status"]')[0]!.textContent).toBe("Saved")
  press("Remove")
  press("Save")
  await settle()
  expect(writes[1]!.body).toEqual({ feeds: [{ path: "/news.xml", collections: ["news"] }] })
})

test("a 422 shows on the row of the feed it names, and a collection the site no longer has is sent, not dropped", async () => {
  const message = 'settings.feeds[1].collections[0] "gone" is not a page collection the CMS stores on this site'
  const feeds = [
    { path: "/a.xml", collections: ["posts"] },
    { path: "/b.xml", collections: ["gone"] },
  ]
  const writes = await mount(feeds, "admin", message)
  press("Save")
  await settle()
  expect(writes[0]!.body).toEqual({ feeds })
  expect(all("li > .cms-error").map(({ textContent }) => textContent)).toEqual(["", message])
})

test("a member who is not an admin reads the feeds and has no save", async () => {
  await mount([{ path: "/feed.xml", collections: ["posts"] }], "editor")
  expect(all<HTMLInputElement>("li input")[0]!.value).toBe("/feed.xml")
  expect(all("button").map(({ textContent }) => textContent)).not.toContain("Save")
  expect(all("[inert]")).toHaveLength(1)
})

test("a saved webhook keeps its id and shows no secret; Generate fills the field, and a refusal shows on its row", async () => {
  const saved = { id: "w1", url: "https://a.example.com/", events: ["deleted"] }
  const message = "settings.webhooks[1].url cannot be used: http: is not https:"
  const writes = await mount([], "admin", message, [saved])
  const inputs = () => all<HTMLElement>("li").map((row) => [...row.querySelectorAll("input")])
  expect(inputs()[0]!.map(({ value }) => value)).toEqual(["https://a.example.com/", ""])
  press("Add webhook")
  const [url, secret] = inputs()[1]!
  expect(secret!.value).toBe("")
  press("Generate", 1)
  expect(atob(/^whsec_(.+)$/.exec(secret!.value)![1]!)).toHaveLength(32)
  url!.value = "http://b.example.com/"
  all<HTMLSelectElement>("li")[1]!.querySelector("select")!.options[0]!.selected = true
  press("Save")
  await settle()
  expect(writes[0]!.body).toEqual({
    feeds: [],
    webhooks: [saved, { url: "http://b.example.com/", secret: secret!.value, events: ["published"] }],
  })
  expect(all("li > .cms-error").map(({ textContent }) => textContent)).toEqual(["", message])
})

test("without webhooks in the answer an admin reads what they need, and a save sends none", async () => {
  const writes = await mount([])
  expect(doc.body.textContent).toContain("Webhooks need @hamur/notifications in the app")
  expect(all("button").map(({ textContent }) => textContent)).not.toContain("Add webhook")
  press("Save")
  await settle()
  expect(writes[0]!.body).toEqual({ feeds: [] })
})
