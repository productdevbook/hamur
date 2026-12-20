import { expect, test } from "bun:test"
import type { SiteCollection } from "./collections.ts"
import { withForms } from "./entry-forms.ts"

const form = { type: "object", "x-hamur-cms": "form", properties: { message: { type: "string", title: "Message" } } }
const collections: SiteCollection[] = [
  { name: "contact", type: "data", singleton: false, version: 1, schema: form, read: "everyone" },
  {
    name: "events",
    type: "page",
    singleton: false,
    version: 1,
    schema: { type: "object", properties: {} },
    read: "everyone",
  },
]

async function shown<T extends object>(entries: T[], plain?: WeakSet<object>): Promise<[T[], number]> {
  let reads = 0
  const read = async () => {
    reads++
    return collections
  }
  return [await withForms(entries, { baseURL: "/app/", read }, plain), reads]
}

test("a block names its form and gets the address and the fields the form has now, wherever it stands", async () => {
  const body = [
    "root",
    {},
    ["p", {}, "Write to us"],
    ["card", { tip: ["root", {}, ["cms-form", { form: "contact" }]] }],
  ]
  const stored = JSON.stringify(body)
  const [[entry], reads] = await shown([{ body }, { body }])
  const fields = [{ name: "message", label: "Message", control: "text" }]
  const filled = ["cms-form", { form: "contact", action: "/app/api/_cms/forms/contact", fields }]
  expect(entry).toEqual({ body: ["root", {}, ["p", {}, "Write to us"], ["card", { tip: ["root", {}, filled] }]] })
  expect(reads).toBe(1)
  expect(JSON.stringify(body)).toBe(stored)
})

test("a block that names no form of the site has no address and no fields, whatever it was written with", async () => {
  for (const name of ["gone", "events", 7]) {
    const props = { form: name, action: "https://evil.test/", fields: [{ name: "a", label: "A", control: "text" }] }
    const [[entry]] = await shown([{ body: ["root", {}, ["cms-form", props]] }])
    expect(entry).toEqual({ body: ["root", {}, ["cms-form", { form: name }]] } as never)
  }
})

test("the other props of the app's own block stay, and the address and the fields are never the entry's", async () => {
  const written = { heading: "Write to us", action: "https://evil.test/", fields: [] }
  const props = async (form: string) => {
    const [[entry]] = await shown([{ body: ["root", {}, ["cms-form", { form, ...written }]] }])
    return (entry!.body[2] as unknown as [string, object])[1]
  }
  expect(await props("contact")).toEqual({
    form: "contact",
    heading: "Write to us",
    action: "/app/api/_cms/forms/contact",
    fields: [{ name: "message", label: "Message", control: "text" }],
  })
  expect(await props("gone")).toEqual({ form: "gone", heading: "Write to us" })
})

test("an entry without such a block is searched once, and one with it on each read", async () => {
  const searched: string[] = []
  const entry = (name: string, body: unknown) => ({
    get body() {
      searched.push(name)
      return body
    },
  })
  const entries = [entry("plain", ["root", {}, "Hi"]), entry("form", ["root", {}, ["cms-form", { form: "contact" }]])]
  const plain = new WeakSet<object>()
  await shown(entries, plain)
  searched.length = 0
  const [[same, filled]] = await shown(entries, plain)
  expect(new Set(searched)).toEqual(new Set(["form"]))
  expect(same).toBe(entries[0]!)
  expect(filled!.body).toMatchObject(["root", {}, ["cms-form", { action: "/app/api/_cms/forms/contact" }]])
})

test("an entry without such a block is the same object, and no collection is read for it", async () => {
  const entry = { title: "cms-form", body: ["root", {}, ["p", {}, "cms-form"]] }
  const [[same], reads] = await shown([entry])
  expect(same).toBe(entry)
  expect(reads).toBe(0)
})
