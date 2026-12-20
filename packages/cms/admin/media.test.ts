import { expect, test } from "bun:test"
import { JSDOM } from "jsdom"
import type { MdNode } from "hamur/markdown"
import type { AdminMediaFile } from "../src/server/admin/media.ts"
import { mountAdmin } from "./app.ts"
import { createApi } from "./api.ts"
import { blockEditor } from "./blocks.ts"
import { entryForm } from "./form.ts"
import { createMediaClient } from "./media-client.ts"

type Call = { method: string; url: string; body?: unknown }

const CAT: AdminMediaFile = {
  id: "m1",
  name: "cat.png",
  folder: "pets",
  type: "image/png",
  bytes: 10,
  width: 8,
  height: 4,
  alt: null,
  focal: null,
  version: 1,
  url: "/_hamur/cms/media/m1.1.png",
  thumb: "/thumb.png",
  uses: 0,
  trashed: false,
  createdAt: "2026-01-01T00:00:00.000Z",
  usedBy: [],
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 5))

type Given = [number, unknown] | undefined
type Answering = (call: Call) => Given | Promise<Given>

function setup(answer: Answering = () => undefined) {
  const { window } = new JSDOM('<!doctype html><body><div id="admin"></div></body>', {
    url: "https://a.test/admin/media",
  })
  const doc = window.document as unknown as Document
  const calls: Call[] = []
  const fetcher = async (url: string, init: RequestInit = {}) => {
    const { method = "GET", body } = init
    const call: Call = {
      method,
      url,
      ...(body === undefined ? {} : { body: typeof body === "string" ? JSON.parse(body) : body }),
    }
    calls.push(call)
    const path = url.replace("/admin/api/", "")
    const given = await answer(call)
    const [status, json] =
      given ??
      (path === "media/folders"
        ? [200, { folders: ["pets"] }]
        : method === "POST" && path === "media"
          ? [201, { id: "up", uploadURL: "https://bucket.test/up?signed" }]
          : path === "media" || path.startsWith("media?")
            ? [200, { items: [CAT], nextCursor: null }]
            : [200, CAT])
    return Response.json(json, { status })
  }
  const button = (label: string) =>
    [...doc.querySelectorAll("button")].find((one) => one.textContent === label && !one.closest("[hidden]"))
  const click = async (label: string) => {
    button(label)!.click()
    await settle()
  }
  const choose = async (label: string, file: File) => {
    const input = doc.querySelector<HTMLInputElement>(`input[type=file][aria-label="${label}"]`)!
    Object.defineProperty(input, "files", { value: [file], configurable: true })
    Object.defineProperty(input, "value", { value: "", writable: true, configurable: true })
    input.dispatchEvent(new window.Event("change") as unknown as Event)
    await settle()
  }
  return { doc, calls, fetcher, click, choose, button, view: window }
}

const PICTURE = new File(["0123456789"], "dog.png", { type: "image/png" })

async function page(answer?: Answering) {
  const made = setup(answer)
  mountAdmin(made.doc, { base: "/admin", user: "ada", can: ["Cms::media"], collections: [] }, made.fetcher)
  await settle()
  return made
}

const writes = (calls: Call[]) => calls.filter(({ method }) => method !== "GET")

test("an upload reserves, sends the file to the signed URL with its type, and completes", async () => {
  const { calls, choose, doc } = await page()
  expect([...doc.querySelectorAll("nav a")].map((link) => link.textContent)).toContain("Media")
  await choose("Upload files", PICTURE)
  expect(writes(calls)).toEqual([
    { method: "POST", url: "/admin/api/media", body: { name: "dog.png", type: "image/png", bytes: 10, folder: "" } },
    { method: "PUT", url: "https://bucket.test/up?signed", body: PICTURE },
    { method: "POST", url: "/admin/api/media/up/complete", body: {} },
  ])
  expect(doc.body.textContent).toContain("Uploaded")
})

test("a refused upload says why, from the API or from the storage", async () => {
  const full = await page(({ method, url }) =>
    method === "POST" && url.endsWith("/media")
      ? [413, { message: "This site's plan allows 1.0 GB of media." }]
      : undefined,
  )
  await full.choose("Upload files", PICTURE)
  expect(full.doc.body.textContent).toContain("dog.png: This site's plan allows 1.0 GB of media.")
  expect(writes(full.calls)).toHaveLength(1)
  const storage = await page(({ method }) => (method === "PUT" ? [403, {}] : undefined))
  await storage.choose("Upload files", PICTURE)
  expect(storage.doc.body.textContent).toContain("dog.png was not uploaded: the storage answered 403")
  expect(writes(storage.calls).slice(2)).toEqual([{ method: "POST", url: "/admin/api/media/up/cancel", body: {} }])
  const refused = await page(({ url }) => (url.endsWith("/complete") ? [415, { message: "not an image" }] : undefined))
  await refused.choose("Upload files", PICTURE)
  expect(refused.doc.body.textContent).toContain("dog.png: not an image")
  expect(writes(refused.calls).at(-1)!.url).toBe("/admin/api/media/up/cancel")
})

test("a file is edited, replaced at the version shown and moved to the trash with how many entries use it", async () => {
  const used = { ...CAT, uses: 3, usedBy: [{ collection: "posts", id: "one" }] }
  const { doc, calls, click, choose } = await page(({ url }) => (url.endsWith("/media/m1") ? [200, used] : undefined))
  await click("cat.png")
  expect([...doc.querySelectorAll(".cms-media-detail li")].map((line) => line.textContent)).toEqual([
    "posts/one",
    "2 other entries",
  ])
  const type = (id: string, value: string) => (doc.querySelector<HTMLInputElement>(`#cms-media-${id}`)!.value = value)
  type("alt", "A cat")
  type("focal-x", "25")
  type("focal-y", "100")
  await click("Save")
  await choose("Replace cat.png", PICTURE)
  const questions: string[] = []
  let sure = false
  doc.defaultView!.confirm = (text) => {
    questions.push(text!)
    return sure
  }
  await click("Move to trash")
  sure = true
  await click("Move to trash")
  expect(questions[0]).toBe("Move cat.png to the trash? 3 entries use it and will show it as missing.")
  expect(writes(calls).find(({ url }) => url.endsWith("/api/media"))!.body).toEqual({
    name: "dog.png",
    type: "image/png",
    bytes: 10,
    replaces: "m1",
  })
  expect(writes(calls).filter(({ url }) => url.includes("/m1"))).toEqual([
    {
      method: "PATCH",
      url: "/admin/api/media/m1",
      body: { alt: "A cat", focal: { x: 0.25, y: 1 } },
    },
    { method: "POST", url: "/admin/api/media/m1/replace", body: { upload: "up", version: 1 } },
    { method: "DELETE", url: "/admin/api/media/m1", body: { confirm: true } },
  ])
})

test("Replace keeps what is typed and not saved, and Save sends the fields that were typed alone", async () => {
  let stored = CAT
  const { doc, calls, click, choose } = await page(({ method, url, body }) => {
    if (!url.includes("/media/m1")) return undefined
    if (method === "PATCH") stored = { ...stored, ...(body as object) }
    if (url.endsWith("/replace")) stored = { ...stored, name: "dog.png", folder: "theirs", version: 2 }
    return [200, stored]
  })
  await click("cat.png")
  const input = (id: string) => doc.querySelector<HTMLInputElement>(`#cms-media-${id}`)!
  const values = () => ["name", "folder", "alt"].map((id) => input(id).value)
  input("alt").value = "A cat"
  await choose("Replace cat.png", PICTURE)
  expect(values()).toEqual(["dog.png", "theirs", "A cat"])
  await click("Save")
  expect(writes(calls).at(-1)!.body).toEqual({ alt: "A cat" })
  expect(values()).toEqual(["dog.png", "theirs", "A cat"])
  input("alt").value = ""
  await click("Save")
  expect(writes(calls).at(-1)!.body).toEqual({ alt: null })
})

test("a file in the trash is restored or deleted, and a delete says that copies stay", async () => {
  const { doc, calls, click, button } = await page(({ url }) =>
    url.endsWith("/media/m1") ? [200, { ...CAT, trashed: true }] : undefined,
  )
  await click("cat.png")
  expect([button("Save"), doc.querySelector(".cms-media-picture")]).toEqual([undefined, null])
  await click("Restore")
  let question = ""
  doc.defaultView!.confirm = (text) => {
    question = text!
    return true
  }
  await click("Delete")
  expect(question).toBe("Delete cat.png for good? Copies that browsers and CDNs keep stay until they expire.")
  expect(writes(calls)).toEqual([
    { method: "POST", url: "/admin/api/media/m1/restore", body: {} },
    { method: "POST", url: "/admin/api/media/m1/delete", body: { confirm: false } },
  ])
})

test("the library is searched by name, folder and trash", async () => {
  const { doc, calls, view } = await page()
  const change = async (label: string, value: string, event: string) => {
    const field = doc.querySelector<HTMLInputElement>(`[aria-label="${label}"]`)!
    field.value = value
    field.dispatchEvent(new view.Event(event) as unknown as Event)
    await settle()
  }
  await change("Search files", "c a", "input")
  await change("Folder", "/pets", "change")
  await change("Show", "trash", "change")
  expect(calls.slice(-3).map(({ url }) => url.slice("/admin/api/".length))).toEqual([
    "media?text=c+a",
    "media?text=c+a&folder=pets",
    "media?text=c+a&folder=pets&trash=true",
  ])
})

test("a new search takes Load more away until its first files are there, so no old page joins them", async () => {
  const slow = Promise.withResolvers<Given>()
  const { doc, button, click, calls, view } = await page(({ url }) =>
    url.endsWith("text=c")
      ? slow.promise
      : url.endsWith("/media")
        ? [200, { items: [CAT], nextCursor: "old" }]
        : undefined,
  )
  expect(button("Load more")).toBeDefined()
  const search = doc.querySelector<HTMLInputElement>('[aria-label="Search files"]')!
  search.value = "c"
  search.dispatchEvent(new view.Event("input") as unknown as Event)
  await settle()
  expect(button("Load more")).toBeUndefined()
  slow.resolve([200, { items: [{ ...CAT, name: "c.png" }], nextCursor: "new" }])
  await settle()
  expect([...doc.querySelectorAll(".cms-media li")].map((item) => item.textContent)).toEqual(["c.png"])
  await click("Load more")
  expect(calls.at(-1)!.url).toBe("/admin/api/media?text=c&cursor=new")
})

test("a folder chosen while the list is read again after an upload stays chosen", async () => {
  const slow = Promise.withResolvers<Given>()
  let asked = 0
  const { doc, calls, choose, view } = await page(({ url }) =>
    url.endsWith("/media/folders") && ++asked > 1 ? slow.promise : undefined,
  )
  await choose("Upload files", PICTURE)
  const folder = doc.querySelector<HTMLSelectElement>('[aria-label="Folder"]')!
  folder.value = "/pets"
  folder.dispatchEvent(new view.Event("change") as unknown as Event)
  slow.resolve([200, { folders: ["pets"] }])
  await settle()
  expect([asked, folder.value, calls.at(-1)!.url]).toEqual([2, "/pets", "/admin/api/media?folder=pets"])
})

test("a write that ends once another file is open leaves what is typed there", async () => {
  const DOG = { ...CAT, id: "m2", name: "dog.png" }
  const slow = Promise.withResolvers<Given>()
  const { doc, click } = await page(({ method, url }) => {
    if (method === "PATCH") return slow.promise
    if (url.endsWith("/media/m2")) return [200, DOG]
    return url.endsWith("/media") ? [200, { items: [CAT, DOG], nextCursor: null }] : undefined
  })
  await click("cat.png")
  await click("Save")
  await click("dog.png")
  const alt = () => doc.querySelector<HTMLInputElement>("#cms-media-alt")!
  alt().value = "A dog"
  slow.resolve([200, CAT])
  await settle()
  expect([doc.querySelector(".cms-media-detail h2")!.textContent, alt().value]).toEqual(["dog.png", "A dog"])
  expect(doc.querySelector(".cms-notice")!.textContent).toBe("Saved")
})

test("a media field names its file, and chooses another from the library or none", async () => {
  const { doc, fetcher, click, button } = setup()
  const media = createMediaClient(createApi("/admin", fetcher), fetcher)
  const schema = { type: "object", properties: { cover: { type: "string", "x-hamur-cms": "media" } } }
  const form = entryForm({ doc, references: async () => [], media }, schema, { cover: "old" })
  doc.body.replaceChildren(form.element)
  await settle()
  expect(doc.querySelector(".cms-media-chosen")!.textContent).toBe("cat.png")
  expect(form.value()).toEqual({ cover: "old" })
  await click("Choose a file")
  await click("cat.png")
  expect(form.value()).toEqual({ cover: "m1" })
  expect(doc.querySelector<HTMLElement>(".cms-media-panel")!.hidden).toBe(true)
  await click("Remove the file")
  expect(form.value()).toEqual({})
  expect(button("Remove the file")).toBeUndefined()
})

test("a media field keeps the id of a file the library does not have", async () => {
  const { doc, fetcher } = setup(() => [404, { message: "gone" }])
  const media = createMediaClient(createApi("/admin", fetcher), fetcher)
  const schema = { type: "object", properties: { cover: { type: "string", "x-hamur-cms": "media" } } }
  const form = entryForm({ doc, references: async () => [], media }, schema, { cover: "old" })
  doc.body.replaceChildren(form.element)
  await settle()
  expect(doc.querySelector(".cms-media-chosen")!.textContent).toBe("old is not in the library")
  expect(form.value()).toEqual({ cover: "old" })
})

test("an image of the editor takes a picture of the library: the panel lists pictures alone and fills in the reference", async () => {
  const { doc, calls, fetcher, click } = setup()
  const media = createMediaClient(createApi("/admin", fetcher), fetcher)
  const body = ["root", {}, ["p", {}, ["img", { src: "/a.png", alt: "" }]]] as MdNode
  const editor = blockEditor({ doc, references: async () => [], blocks: [], media }, "Body", body)
  doc.body.replaceChildren(editor.element)
  await click("Choose from the library")
  expect(doc.querySelector('[aria-label="Upload files"]')!.getAttribute("accept")).toBe("image/*")
  expect(calls.map(({ url }) => url)).toContain("/admin/api/media?kind=image")
  await click("cat.png")
  expect(editor.value()).toEqual(["root", {}, ["p", {}, ["img", { src: "/_hamur/cms/media/m1", alt: "" }]]])
  expect(doc.querySelector<HTMLElement>(".cms-media-panel")!.hidden).toBe(true)
})

test("Enter in the search of a panel sends nothing to the form around it", async () => {
  const { doc, fetcher, click, view } = setup()
  const media = createMediaClient(createApi("/admin", fetcher), fetcher)
  const editor = blockEditor({ doc, references: async () => [], blocks: [], media }, "Body", [
    "root",
    {},
    ["p", {}, ["img", { src: "/a.png", alt: "" }]],
  ])
  doc.body.replaceChildren(editor.element)
  await click("Choose from the library")
  const seen: string[] = []
  doc.body.addEventListener("keydown", (event) => void seen.push(event.key))
  const enter = new view.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })
  doc.querySelector('[aria-label="Search files"]')!.dispatchEvent(enter as unknown as Event)
  expect([enter.defaultPrevented, seen]).toEqual([true, []])
})
