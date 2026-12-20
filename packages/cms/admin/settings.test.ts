import { expect, test } from "bun:test"
import { JSDOM } from "jsdom"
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

/** Each field marked as refused: its row, its text or the options chosen in it, and the line that describes it, which stands in the same field. */
const refused = () =>
  all<HTMLInputElement | HTMLSelectElement>("[aria-invalid=true]").map((native) => [
    all("li").indexOf(native.closest("li")!),
    "selectedOptions" in native ? [...native.selectedOptions].map(({ textContent }) => textContent) : native.value,
    native.closest(".cms-field")!.querySelector(`#${native.getAttribute("aria-describedby")}`)?.textContent,
  ])

async function mount(feeds: unknown[], editable = true, refuse?: string | string[], webhooks?: unknown[]) {
  const messages = [refuse ?? []].flat()
  const writes: Array<{ method: string; url: string; type: string | null; body: unknown }> = []
  const api = createApi("/admin", async (url, init = {}) => {
    if (!init.method) return Response.json({ version: 4, feeds, webhooks })
    const body = JSON.parse(String(init.body)) as { version: number }
    writes.push({ method: init.method, url, type: new Headers(init.headers).get("content-type"), body })
    const message = messages.shift()
    return message === undefined
      ? Response.json({ ...body, version: body.version + 1 })
      : Response.json({ message }, { status: 422 })
  })
  const collections = [
    { name: "posts", type: "page" as const, schema: {} },
    { name: "news", type: "page" as const, schema: { title: "The news" } },
    { name: "authors", type: "data" as const, schema: {} },
  ]
  const page = settingsPage({ doc, api, editable, collections, files: ["guides"] })
  doc.body.replaceChildren(page.element)
  await page.loaded
  return writes
}

test("/settings is the settings page", () => {
  expect(pageOf("/admin", "/admin/settings")).toEqual({ name: "settings" })
  expect(pageOf("/admin", "/admin/settings/x")).toEqual({ name: "missing" })
})

test("the locale fallback is a switch of an app with locales, sent when it changed", async () => {
  const writes: unknown[] = []
  const api = createApi("/admin", async (_url, init = {}) => {
    if (init.method) writes.push(JSON.parse(String(init.body)))
    return Response.json({ version: 4 + writes.length, feeds: [], localeFallback: writes.length > 0 })
  })
  const page = settingsPage({ doc, api, editable: true, collections: [] })
  doc.body.replaceChildren(page.element)
  await page.loaded
  press("Save")
  await settle()
  const control = all<HTMLElement>("hamur-switch")[0]!
  control.dispatchEvent(new window.CustomEvent("checkedchange", { detail: { value: true } }) as never)
  press("Save")
  await settle()
  expect(writes).toEqual([
    { version: 4, feeds: [] },
    { version: 5, feeds: [], localeFallback: true },
  ])
  await mount([])
  expect(all("hamur-switch")).toEqual([])
})

test("what the site uses of its plan stands first, with the limit where the plan has one", async () => {
  const usage = {
    entries: { value: 3, limit: 500 },
    media_bytes: { value: 1_250_000_000, limit: 5_000_000_000 },
    users: { value: 2 },
  }
  const api = createApi("/admin", async () => Response.json({ version: 0, feeds: [], usage }))
  const page = settingsPage({ doc, api, editable: false, collections: [] })
  await page.loaded
  expect(page.element.querySelector("h2")!.textContent).toBe("Usage")
  expect([...page.element.querySelectorAll("dt, dd")].map(({ textContent }) => textContent)).toEqual([
    "Entries",
    "3 of 500",
    "Media",
    "1.3 GB of 5.0 GB",
    "Users",
    "2",
  ])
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
        version: 4,
        feeds: [
          { path: "/feed.xml", collections: ["posts"], limit: 5 },
          { path: "/news.xml", collections: ["news"] },
        ],
      },
    },
  ])
  expect(all('[role="status"]')[0]!.textContent).toBe("Saved")
  press("Remove")
  expect([all("ol > li").length, doc.activeElement!.textContent]).toEqual([1, "Remove"])
  press("Save")
  await settle()
  expect(writes[1]!.body).toEqual({ version: 5, feeds: [{ path: "/news.xml", collections: ["news"] }] })
  press("Remove")
  expect([all("ol > li").length, doc.activeElement!.textContent]).toEqual([0, "Add feed"])
})

test("the time zone is sent once it is changed, and a refusal of it shows beside its field", async () => {
  const message = 'settings.timeZone must be the IANA name of a time zone, such as "Europe/Istanbul" (got "Mars")'
  const writes = await mount([], true, message)
  const zone = all<HTMLInputElement>("#cms-time-zone")[0]!
  zone.value = "Mars"
  press("Save")
  await settle()
  expect(zone.closest(".cms-field")!.querySelector(".cms-error")!.textContent).toBe(message)
  zone.value = "Europe/Istanbul"
  press("Save")
  await settle()
  press("Save")
  await settle()
  expect(writes.map(({ body }) => body)).toEqual([
    { version: 4, feeds: [], timeZone: "Mars" },
    { version: 4, feeds: [], timeZone: "Europe/Istanbul" },
    { version: 5, feeds: [] },
  ])
})

test("the zone another tab saved is the one the admin shows dates in once the settings are read", async () => {
  const api = createApi("/admin", async () => Response.json({ version: 4, feeds: [], timeZone: "Europe/Istanbul" }))
  const zones: Array<string | undefined> = []
  const page = settingsPage({ doc, api, editable: true, collections: [], zoned: (zone) => void zones.push(zone) })
  await page.loaded
  expect(zones).toEqual(["Europe/Istanbul"])
})

test("a 422 shows beside the field of the feed it names, and a collection the site no longer has is sent, not dropped", async () => {
  const message = 'settings.feeds[1].collections[0] "gone" is not a page collection the CMS stores on this site'
  const feeds = [
    { path: "/a.xml", collections: ["posts"] },
    { path: "/b.xml", collections: ["gone"] },
  ]
  const writes = await mount(feeds, true, message)
  press("Save")
  await settle()
  expect(writes[0]!.body).toEqual({ version: 4, feeds })
  expect(refused()).toEqual([[1, ["gone"], message]])
})

test("a refusal is the notice and, of a whole row, the end of that row too, until the next answer", async () => {
  const ofRow = 'settings.webhooks[1] has no key "x"'
  const changed = "These settings changed since you opened them (version 4, now 5). Reload to see the changes."
  const url = "https://a.example.com/"
  const webhooks = ["w1", "w2"].map((id) => ({ id, url, events: ["deleted"] }))
  await mount([], true, [ofRow, changed], webhooks)
  const lines = () => all<HTMLElement>("li").map((row) => row.querySelector(".cms-error")?.textContent)
  const notice = () => all('[role="status"]')[0]!.textContent
  press("Save")
  await settle()
  expect([lines(), refused(), notice()]).toEqual([[undefined, ofRow], [], ofRow])
  press("Save")
  await settle()
  expect([lines(), notice()]).toEqual([[undefined, undefined], changed])
  press("Save")
  await settle()
  expect([lines(), notice()]).toEqual([[undefined, undefined], "Saved"])
})

test("a member the policies do not let save reads the feeds and has no save", async () => {
  await mount([{ path: "/feed.xml", collections: ["posts"] }], false)
  expect(all<HTMLInputElement>("li input")[0]!.value).toBe("/feed.xml")
  expect(all("button").map(({ textContent }) => textContent)).not.toContain("Save")
  expect(all("[inert]")).toHaveLength(1)
})

test("a saved webhook keeps its id and shows no secret; Generate fills the field, and a refusal shows beside its field", async () => {
  const saved = { id: "w1", url: "https://a.example.com/", events: ["deleted"] }
  const message = "settings.webhooks[1].url cannot be used: http: is not https:"
  const writes = await mount([], true, message, [saved])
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
    version: 4,
    feeds: [],
    webhooks: [saved, { url: "http://b.example.com/", secret: secret!.value, events: ["published"] }],
  })
  expect(refused()).toEqual([[1, "http://b.example.com/", message]])
})

test("without webhooks in the answer an admin reads what they need, and a save sends none", async () => {
  const writes = await mount([])
  expect(doc.body.textContent).toContain("Webhooks need @hamur/notifications in the app")
  expect(all("button").map(({ textContent }) => textContent)).not.toContain("Add webhook")
  press("Save")
  await settle()
  expect(writes[0]!.body).toEqual({ version: 4, feeds: [] })
})

test("the page takes no edit and no second save while one runs, so its answer replaces nothing typed meanwhile", async () => {
  const writes = await mount([], true, undefined, [{ id: "w", url: "https://a.test/", events: ["deleted"] }])
  const page = all<HTMLElement>(".cms-page")[0]!
  press("Save")
  expect(page.hasAttribute("inert")).toBe(true)
  press("Save")
  await settle()
  expect([page.hasAttribute("inert"), writes.length]).toEqual([false, 1])
})

test("the theme and the extensions are sent when they changed; a theme the app dropped stays until another is chosen", async () => {
  const writes: unknown[] = []
  const stored = {
    feeds: [],
    theme: "gone",
    themes: ["paper", "ink"],
    extensions: ["shop"],
    installed: ["shop", "seo"],
  }
  const api = createApi("/admin", async (_url, init = {}) => {
    if (init.method) writes.push(JSON.parse(String(init.body)))
    return Response.json({ ...stored, version: 4 + writes.length })
  })
  const panel = doc.createElement("section")
  panel.id = "own-panel"
  const page = settingsPage({ doc, api, editable: true, collections: [], panels: () => [panel] })
  doc.body.replaceChildren(page.element)
  await page.loaded
  expect(doc.getElementById("own-panel")).not.toBeNull()
  const selectOf = (label: string) =>
    doc.getElementById(
      all<HTMLLabelElement>("label").find(({ textContent }) => textContent === label)!.htmlFor,
    ) as HTMLSelectElement
  const theme = selectOf("Theme")
  expect(theme.selectedOptions[0]!.textContent).toBe("gone (not in the app)")
  press("Save")
  await settle()
  theme.value = [...theme.options].find(({ textContent }) => textContent === "ink")!.value
  theme.dispatchEvent(new window.Event("change", { bubbles: true }) as never)
  const extensions = selectOf("Extensions")
  for (const option of extensions.options) option.selected = option.textContent === "seo"
  extensions.dispatchEvent(new window.Event("change", { bubbles: true }) as never)
  press("Save")
  await settle()
  expect(writes).toEqual([
    { version: 4, feeds: [] },
    { version: 5, feeds: [], theme: "ink", extensions: ["seo"] },
  ])
  await mount([])
  expect(all("label").map(({ textContent }) => textContent)).not.toContain("Theme")
})

test("the address of the forms' mail is sent once it is changed, null when it is emptied, and a refusal shows beside its field", async () => {
  const message = 'settings.formsTo must be one address, such as "ada@example.com", or null (got "ada")'
  const writes = await mount([], true, message)
  const address = all<HTMLInputElement>("#cms-forms-to")[0]!
  for (const value of ["ada", "ada@a.test", "ada@a.test", ""]) {
    address.value = value
    press("Save")
    await settle()
    if (value === "ada") expect(address.closest(".cms-field")!.querySelector(".cms-error")!.textContent).toBe(message)
  }
  expect(writes.map(({ body }) => body)).toEqual([
    { version: 4, feeds: [], formsTo: "ada" },
    { version: 4, feeds: [], formsTo: "ada@a.test" },
    { version: 5, feeds: [] },
    { version: 6, feeds: [], formsTo: null },
  ])
})

test("the collections that take comments and who may send one are sent once they are changed, and a refusal shows beside them", async () => {
  const message = 'settings.comments.collections: no collection "news" with entries on this site'
  const writes = await mount([], true, message)
  const fields = all("select").slice(-2) as HTMLSelectElement[]
  const [collections, from] = fields as [HTMLSelectElement, HTMLSelectElement]
  expect([...collections.options].map(({ textContent }) => textContent)).toEqual([
    "posts",
    "The news",
    "authors",
    "guides",
  ])
  expect([...from.options].map(({ textContent }) => textContent)).toEqual(["Signed-in users", "Everyone"])
  collections.options[1]!.selected = true
  from.options[1]!.selected = true
  for (const error of [message, undefined, undefined]) {
    press("Save")
    await settle()
    if (error !== undefined) expect(all(".cms-error").map(({ textContent }) => textContent)).toContain(message)
  }
  const comments = { collections: ["news"], guests: true }
  expect(writes.map(({ body }) => body)).toEqual([
    { version: 4, feeds: [], comments },
    { version: 4, feeds: [], comments },
    { version: 5, feeds: [] },
  ])
})
