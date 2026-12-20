import { expect, test } from "bun:test"
import { JSDOM } from "jsdom"
import type { ListedCollection } from "../src/server/admin/api.ts"
import { schemaProblem } from "../src/server/json-schema.ts"
import { createApi } from "./api.ts"
import { pageOf } from "./app.ts"
import { collectionsPage, type CollectionsContext } from "./collections.ts"

const { window } = new JSDOM("<!doctype html><body></body>", { url: "https://a.test/admin/collections" })
const doc = window.document as unknown as Document
const settle = () => new Promise((resolve) => setTimeout(resolve, 5))

const KINDS = {
  title: { type: "string", title: "Title", minLength: 1 },
  intro: { type: "string", "x-hamur-cms": "textarea" },
  text: { type: "array", "x-hamur-cms": "markdown" },
  price: { type: "number", minimum: 0 },
  seats: { type: "integer" },
  free: { type: "boolean" },
  day: { type: "string", format: "date" },
  at: { type: "string", format: "date-time" },
  kind: { enum: ["a", "b"] },
  tags: { type: "array", items: { enum: ["x"] }, uniqueItems: true },
  cover: { type: "string", "x-hamur-cms": "media" },
  author: { type: "string", "x-hamur-cms": { reference: "authors" } },
  rows: { type: "array", items: { type: "object", properties: { n: { type: "number" } }, required: ["n"] } },
  place: { type: "object", properties: { city: { type: "string" } }, required: [] },
  list: { type: "array", items: { type: "string" } },
}
const events: ListedCollection = {
  name: "events",
  type: "page",
  singleton: false,
  app: false,
  version: 3,
  read: "everyone",
  schema: { type: "object", properties: KINDS, required: ["title"], additionalProperties: false },
}
const posts: ListedCollection = { ...events, name: "posts", app: true, version: null }

async function mount(
  items: ListedCollection[],
  editable = true,
  refuse?: string,
  sure = true,
  more: { separate?: boolean; notice?: string; kinds?: CollectionsContext["kinds"] } = {},
) {
  const writes: Array<{ method: string; url: string; body: Record<string, unknown> }> = []
  const saved: ListedCollection[] = []
  const removed: string[] = []
  const asked: string[] = []
  const api = createApi("/admin", async (url, init = {}) => {
    if (!init.method) return Response.json({ items })
    const body = JSON.parse(String(init.body)) as Record<string, unknown>
    writes.push({ method: init.method, url, body })
    if (refuse !== undefined) return Response.json({ message: refuse }, { status: 409 })
    const { notice } = more
    return Response.json({
      name: body.name ?? "events",
      version: Number(body.version ?? 0) + 1,
      ...(notice === undefined ? {} : { notice }),
    })
  })
  const page = collectionsPage({
    doc,
    api,
    editable,
    separate: more.separate ?? false,
    kinds: more.kinds ?? [],
    saved: (collection) => void saved.push(collection),
    removed: (name) => void removed.push(name),
    confirm: (question) => {
      asked.push(question)
      return sure
    },
  })
  doc.body.replaceChildren(page.element)
  await page.loaded
  return { writes, saved, removed, asked }
}

const section = (name: string) => doc.body.querySelector<HTMLElement>(`[data-collection="${name}"]`)!
const press = async (within: ParentNode, label: string) => {
  ;[...within.querySelectorAll("button")].findLast((button) => button.textContent === label)!.click()
  await settle()
}
const labelled = <T extends HTMLElement = HTMLInputElement>(within: ParentNode, label: string) => [
  ...within.querySelectorAll<T>(`[aria-label="${label}"]`),
]

const submit = () =>
  doc.body.querySelector("form")!.dispatchEvent(new window.Event("submit", { cancelable: true }) as unknown as Event)

test("/collections is a page of the admin", () => {
  expect(pageOf("/admin", "/admin/collections")).toEqual({ name: "collections" })
  expect(pageOf("/admin", "/admin/collections/x")).toEqual({ name: "missing" })
})

test("a save of an unchanged form sends every kind of field as it is stored, with the version opened", async () => {
  const { writes, saved } = await mount([events])
  await press(section("events"), "Save")
  const { type, singleton, schema } = events
  expect(writes).toEqual([
    { method: "PATCH", url: "/admin/api/collections/events", body: { version: 3, type, singleton, schema } },
  ])
  expect(section("events").textContent).toContain("Saved")
  expect(saved).toEqual([{ ...events, version: 4 }])
  await press(section("events"), "Save")
  expect(writes[1]!.body.version).toBe(4)
})

test("names, labels and options with spaces or lines are saved as they are stored until they are edited", async () => {
  const schema = {
    type: "object",
    title: " Shows ",
    properties: {
      " title ": { type: "string", title: " Title " },
      kind: { enum: ["a ", "", "b\nc"] },
      tags: { type: "array", items: { enum: [" x"] } },
      size: { enum: ["s", "m"] },
      author: { type: "string", "x-hamur-cms": { reference: " authors" } },
    },
    required: [" title "],
  }
  const { writes } = await mount([{ ...events, schema }])
  await press(section("events"), "Save")
  expect(writes[0]!.body.schema).toEqual(schema)
  labelled(section("events"), "Field name")[0]!.value = " name "
  await press(section("events"), "Save")
  const sent = writes[1]!.body.schema as { properties: object; required: string[] }
  expect([Object.keys(sent.properties)[0], sent.required]).toEqual(["name", ["name"]])
})

test("a request that fails is said where it was made, and the page goes on", async () => {
  let down = true
  const api = createApi("/admin", async (_url, init = {}) => {
    if (init.method && down) throw new TypeError("Failed to fetch")
    return Response.json(init.method ? { name: "events", version: 4 } : { items: [events] })
  })
  const page = collectionsPage({ doc, api, editable: true, confirm: () => true })
  doc.body.replaceChildren(page.element)
  await page.loaded
  const message = "The server did not answer; check the connection and try again"
  for (const label of ["Save", "Delete"]) {
    await press(section("events"), label)
    expect([label, section("events").querySelector(":scope > [role=status]")!.textContent]).toEqual([label, message])
  }
  submit()
  await settle()
  expect(doc.body.querySelector(".cms-page > [role=status]")!.textContent).toBe(message)
  down = false
  await press(section("events"), "Save")
  expect(section("events").textContent).toContain("Saved")
  const list = collectionsPage({ doc, api: createApi("/admin", () => Promise.reject(new TypeError())), editable: true })
  await list.loaded
  expect(list.element.textContent).toContain(message)
})

test("what is typed while a request runs is kept for the next one", async () => {
  const bodies: Array<Record<string, unknown>> = []
  let open = Promise.withResolvers<void>()
  const api = createApi("/admin", async (_url, init = {}) => {
    if (init.method) bodies.push(JSON.parse(String(init.body)))
    await open.promise
    return Response.json(init.method ? { name: bodies.at(-1)!.name ?? "events", version: 4 } : { items: [events] })
  })
  const page = collectionsPage({ doc, api, editable: true })
  doc.body.replaceChildren(page.element)
  const name = labelled(doc.body, "Collection name")[0]!
  name.value = "fairs"
  submit()
  name.value = "shows"
  open.resolve()
  await page.loaded
  await settle()
  expect([bodies[0]!.name, name.value]).toEqual(["fairs", "shows"])
  open = Promise.withResolvers<void>()
  const label = labelled(section("events"), "Collection label")[0]!
  label.value = "Spring"
  await press(section("events"), "Save")
  label.value = "Summer"
  open.resolve()
  await settle()
  await press(section("events"), "Save")
  expect(bodies.slice(1).map(({ schema }) => (schema as { title: string }).title)).toEqual(["Spring", "Summer"])
})

test("an answer whose body breaks off keeps its status", async () => {
  const broken = () => new ReadableStream({ start: (controller) => controller.error(new TypeError("cut off")) })
  const api = createApi("/admin", async () => new Response(broken(), { status: 409 }))
  expect(await api.send("PATCH", "c/posts/a", {})).toMatchObject({ ok: false, status: 409 })
})

test("a collection made while the list loads is shown once", async () => {
  const stored: ListedCollection[] = []
  const answer = Promise.withResolvers<void>()
  const api = createApi("/admin", async (_url, init = {}) => {
    if (init.method) {
      stored.push({ ...events, version: 1 })
      return Response.json({ name: "events", version: 1 })
    }
    await answer.promise
    return Response.json({ items: stored })
  })
  const page = collectionsPage({ doc, api, editable: true })
  doc.body.replaceChildren(page.element)
  submit()
  await settle()
  answer.resolve()
  await page.loaded
  await settle()
  expect(doc.body.querySelectorAll('[data-collection="events"]')).toHaveLength(1)
})

test("a field is added, given a kind and required; the schema a new field of each kind starts from is one the CMS stores", async () => {
  const { writes } = await mount([{ ...events, schema: { type: "object", properties: {} } }])
  const within = section("events")
  const kinds = ["text", "markdown", "select", "multiselect", "media", "reference", "repeater", "group", "date-time"]
  for (const [at, kind] of kinds.entries()) {
    await press(within, "Add field")
    labelled(within, "Field name").at(-1)!.value = `f${at}`
    const select = labelled<HTMLSelectElement>(within, "Kind").at(-1)!
    select.value = kind
    select.dispatchEvent(new window.Event("change") as unknown as Event)
    const options = labelled<HTMLTextAreaElement>(within, "Options, one per line").at(-1)
    if (kind === "select" || kind === "multiselect") options!.value = "one\n two \n"
    if (kind === "reference") labelled(within, "Collection").at(-1)!.value = "authors"
  }
  const [box] = labelled<HTMLElement>(within, "Required")
  box!.dispatchEvent(new window.CustomEvent("checkedchange", { detail: { value: true } }) as unknown as Event)
  await press(within, "Save")
  const schema = writes[0]!.body.schema as { properties: Record<string, unknown>; required: string[] }
  expect(schema.required).toEqual(["f0"])
  expect(schema.properties.f2).toEqual({ enum: ["one", "two"] })
  expect(schema.properties.f3).toEqual({ type: "array", items: { enum: ["one", "two"] } })
  expect(schema.properties.f5).toEqual({ type: "string", "x-hamur-cms": { reference: "authors" } })
  expect(schemaProblem(schema)).toBeUndefined()
})

test("a field without a name, or a name used twice, is not sent; a refusal shows its message", async () => {
  const first = await mount([events])
  await press(section("events"), "Add field")
  await press(section("events"), "Save")
  expect(section("events").textContent).toContain("Every field needs a name")
  labelled(section("events"), "Field name").at(-1)!.value = "title"
  await press(section("events"), "Save")
  expect(section("events").textContent).toContain('Two fields are named "title"')
  expect(first.writes).toEqual([])
  await mount([events], true, "This collection changed")
  await press(section("events"), "Save")
  expect(section("events").textContent).toContain("This collection changed")
})

test("a collection of the app is shown only, and a user who may not change collections changes none", async () => {
  await mount([posts])
  expect(section("posts").textContent).toContain("defined in content.config.ts")
  expect(section("posts").querySelector("[inert]")).not.toBeNull()
  expect([...section("posts").querySelectorAll("button")].map((button) => button.textContent)).not.toContain("Save")
  await mount([events], false)
  expect(section("events").querySelector("[inert]")).not.toBeNull()
  expect(doc.body.querySelector("form")).toBeNull()
})

test("who may read is sent when it is changed and only then, with what the answer says of the CDN", async () => {
  const notice = "The CDN could not be purged."
  const { writes, saved } = await mount([{ ...events, read: "signedIn" }], true, undefined, true, { notice })
  const [readers] = labelled<HTMLSelectElement>(section("events"), "Who may read")
  expect([...readers!.options].map(({ value, text }) => [value, text])).toEqual([
    ["everyone", "Everyone"],
    ["signedIn", "Signed-in users"],
    ["policy", "Whom the policies allow"],
  ])
  expect(readers!.value).toBe("signedIn")
  expect(section("events").textContent).toContain("not its members alone")
  readers!.value = "policy"
  readers!.dispatchEvent(new window.Event("change") as unknown as Event)
  await press(section("events"), "Save")
  await press(section("events"), "Save")
  expect(writes.map(({ body }) => [Object.hasOwn(body, "read"), body.read])).toEqual([
    [true, "policy"],
    [false, undefined],
  ])
  expect(saved.map(({ read }) => read)).toEqual(["policy", "policy"])
  expect(section("events").textContent).toContain(`Saved. ${notice}`)
})

test("the admin of a static site shows who may read and changes it not", async () => {
  await mount([events], true, undefined, true, { separate: true })
  expect(labelled(section("events"), "Who may read")[0]!.closest("[inert]")).not.toBeNull()
  await mount([events])
  expect(labelled(section("events"), "Who may read")[0]!.closest("[inert]")).toBeNull()
})

test("the heading is the label with the name beside it; a new label is the schema's title, an empty one none", async () => {
  const { writes, saved } = await mount([events])
  const heading = () => section("events").querySelector("h2")!.textContent
  expect(heading()).toBe("events events")
  labelled(section("events"), "Collection label")[0]!.value = " What's on "
  await press(section("events"), "Save")
  expect(heading()).toBe("What's on events")
  expect(writes[0]!.body.schema).toEqual({ ...events.schema, title: "What's on" })
  expect(saved[0]!.schema.title).toBe("What's on")
  labelled(section("events"), "Collection label")[0]!.value = ""
  await press(section("events"), "Save")
  expect(heading()).toBe("events events")
  expect(writes[1]!.body.schema).toEqual(events.schema)
})

test("Delete asks first, sends the version and takes the section away; a refusal keeps it", async () => {
  const unsure = await mount([events], true, undefined, false)
  await press(section("events"), "Delete")
  expect(unsure.asked).toEqual(["Delete the collection events? Its entries must be gone already."])
  expect(unsure.writes).toEqual([])
  const refused = await mount([events], true, "the collection holds 1 entry")
  await press(section("events"), "Delete")
  expect(section("events").textContent).toContain("the collection holds 1 entry")
  expect(refused.removed).toEqual([])
  const { writes, removed } = await mount([events])
  await press(section("events"), "Delete")
  expect(writes).toEqual([{ method: "DELETE", url: "/admin/api/collections/events", body: { version: 3 } }])
  expect(section("events")).toBeNull()
  expect(removed).toEqual(["events"])
  await mount([posts])
  expect([...section("posts").querySelectorAll("button")].map((button) => button.textContent)).not.toContain("Delete")
})

test("New collection makes one and opens its form", async () => {
  const { writes, saved } = await mount([])
  labelled(doc.body, "Collection name")[0]!.value = "events"
  submit()
  await settle()
  expect(writes[0]).toMatchObject({
    method: "POST",
    url: "/admin/api/collections",
    body: { name: "events", type: "page" },
  })
  expect(section("events")).not.toBeNull()
  expect(saved[0]).toMatchObject({ name: "events", version: 1, app: false })
})

test("a field type of an extension is a kind, whose new field starts from its schema", async () => {
  const writes: Array<{ schema: { properties: Record<string, unknown> } }> = []
  const tinted = { type: "string", title: "Tint", "x-hamur-cms": "color" }
  const own = { ...events, schema: { type: "object", properties: { tint: tinted } } }
  const api = createApi("/admin", async (_url, init = {}) => {
    if (!init.method) return Response.json({ items: [own] })
    writes.push(JSON.parse(String(init.body)))
    return Response.json({ name: "events", version: 4 })
  })
  const kinds = [["color", "Color", { type: "string", maxLength: 7, "x-hamur-cms": "color" }]] as const
  const page = collectionsPage({ doc, api, editable: true, kinds })
  doc.body.replaceChildren(page.element)
  await page.loaded
  const [select] = labelled<HTMLSelectElement>(section("events"), "Kind")
  expect(select!.selectedOptions[0]!.textContent).toBe("Color")
  await press(section("events"), "Add field")
  labelled(section("events"), "Field name").at(-1)!.value = "border"
  const added = labelled<HTMLSelectElement>(section("events"), "Kind").at(-1)!
  added.value = [...added.options].find(({ textContent }) => textContent === "Color")!.value
  added.dispatchEvent(new window.Event("change") as unknown as Event)
  await press(section("events"), "Save")
  expect(writes[0]!.schema.properties).toEqual({ tint: tinted, border: kinds[0][2] })
})

test("New form makes a form, which has no type, no singleton and the kinds of field a visitor can fill, none of an extension", async () => {
  const { writes, saved } = await mount([], true, undefined, true, {
    kinds: [["acme-color", "Color", { type: "string" }]],
  })
  labelled(doc.body, "Collection name")[0]!.value = "contact"
  await press(doc.body, "New form")
  expect(writes[0]).toMatchObject({
    method: "POST",
    url: "/admin/api/collections",
    body: { name: "contact", type: "data", singleton: false, schema: { "x-hamur-cms": "form", required: ["message"] } },
  })
  expect(schemaProblem(writes[0]!.body.schema)).toBeUndefined()
  expect(saved.map(({ name }) => name)).toEqual(["contact"])
  const form = section("contact")
  expect(labelled(form, "Type")).toEqual([])
  expect(labelled(form, "Who may read")).toEqual([])
  expect([...labelled<HTMLSelectElement>(form, "Kind")[0]!.options].map(({ value }) => value)).toEqual([
    "text",
    "textarea",
    "number",
    "integer",
    "boolean",
    "date",
    "select",
    "multiselect",
    "json",
  ])
  await press(form, "Save")
  expect(writes[1]!.body.schema).toEqual(writes[0]!.body.schema)
})
