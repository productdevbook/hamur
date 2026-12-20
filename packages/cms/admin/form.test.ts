import { describe, expect, test } from "bun:test"
import { JSDOM } from "jsdom"
import { createApi } from "./api.ts"
import { referencesOf } from "./editor.ts"
import { CODE_NOTE, entryForm, fieldControl, REFERENCES_MAX, type FormContext } from "./form.ts"
import { fieldOf, TEXT_MAX } from "./schema.ts"

const { window } = new JSDOM("<!doctype html><body></body>")
const doc = window.document as unknown as Document

const ctx = (references: Record<string, Array<{ id: string; title: string }>> = {}): FormContext => ({
  doc,
  references: async (collection) => references[collection] ?? [],
})

/** The control of `schema` holding `value`, mounted in the document. */
function render(schema: Record<string, unknown>, value: unknown, context = ctx(), required = false) {
  const control = fieldControl(context, schema, value, "Field", required)
  doc.body.replaceChildren(control.element)
  return control
}

const one = <T extends Element>(selector: string) => doc.body.querySelector(selector) as T
const type = (element: HTMLInputElement | HTMLTextAreaElement, value: string) => {
  element.value = value
  element.dispatchEvent(new window.Event("input", { bubbles: true }))
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

test("a value put into a field of the form takes the place of its control, and one the schema does not name is kept", () => {
  const schema = { type: "object", properties: { title: { type: "string" }, count: { type: "number" } } }
  const form = entryForm(ctx(), schema, { title: "Old", count: 1, extra: "a" })
  doc.body.replaceChildren(form.element)
  type(one('[data-cms-field="count"] input'), "2")
  const control = form.put("title", "New")!
  expect([control.dataset.cmsField, control.querySelector("input")!.value]).toEqual(["title", "New"])
  expect([...form.element.children].indexOf(control)).toBe(0)
  expect(form.put("extra", undefined)).toBeUndefined()
  form.put("other", true)
  expect(form.value()).toEqual({ title: "New", count: 2, other: true })

  const code = entryForm(ctx(), { anyOf: [] }, { title: "Old", extra: "a" })
  code.put("title", "New")
  code.put("extra", undefined)
  expect(code.value()).toEqual({ title: "New" })
  expect(JSON.parse(code.element.querySelector("pre")!.textContent!)).toEqual({ title: "New" })
})

describe("each field type of the schema", () => {
  test("text: an input in hamur-input, limited by maxLength; long text: a textarea", () => {
    const text = render({ type: "string", maxLength: 80 }, "Hello")
    const input = one<HTMLInputElement>("hamur-input > input")
    expect([input.type, input.value, input.maxLength]).toEqual(["text", "Hello", 80])
    type(input, "Hi there")
    expect(text.value()).toBe("Hi there")
    type(input, "")
    expect(text.value()).toBeUndefined()

    for (const schema of [
      { type: "string", "x-hamur-cms": "textarea" },
      { type: "string", maxLength: TEXT_MAX + 1 },
    ]) {
      const long = render(schema, "line one\nline two")
      const area = one<HTMLTextAreaElement>("textarea")
      expect(area.value).toBe("line one\nline two")
      type(area, "changed")
      expect(long.value()).toBe("changed")
    }
  })

  test("rich text: the block editor, whose value is the Markdown AST, and nothing when it is empty", () => {
    const schema = { type: "array", "x-hamur-cms": "markdown" }
    const ast = ["root", {}, ["p", {}, "Hi"]]
    const rich = render(schema, ast)
    expect(one('.cms-editor[role="group"]').getAttribute("aria-label")).toBe("Field")
    expect(one('[role="textbox"]').textContent).toBe("Hi")
    expect(rich.value()).toEqual(ast)
    expect(render(schema, undefined).value()).toBeUndefined()
  })

  test("rich text the editor cannot hold is shown as JSON and kept, with the node it stops at", () => {
    const schema = { type: "array", "x-hamur-cms": "markdown" }
    const reason = () => [...doc.body.querySelectorAll(".cms-hint")].map((hint) => hint.textContent)
    const value = ["root", {}, ["p", {}, "a"], ["p", {}, ["math", {}, "x"]]]
    expect(render(schema, value).value()).toBe(value)
    expect(doc.body.querySelector('[role="textbox"]')).toBeNull()
    expect(JSON.parse(one("pre").textContent!)).toEqual(value)
    expect(reason()).toContain('Not edited here: children[1].children[0]: "math" cannot be written as Markdown')
    render(schema, { type: "root" })
    expect(reason()).toContain(
      'Not edited here: Expected a Markdown AST, ["root", {}, ...children] (got {"type":"root"})',
    )
  })

  test("number and integer: a number input that reads back a number", () => {
    const price = render({ type: "number", minimum: 0 }, 9.5)
    const input = one<HTMLInputElement>("input")
    expect([input.type, input.step, input.min, input.value]).toEqual(["number", "any", "0", "9.5"])
    type(input, "12.25")
    expect(price.value()).toBe(12.25)
    const count = render({ type: "integer" }, undefined)
    expect(one<HTMLInputElement>("input").step).toBe("1")
    expect(count.value()).toBeUndefined()
  })

  test("boolean: a switch whose checkedchange sets the value", () => {
    const flag = render({ type: "boolean" }, true)
    const element = one<HTMLElement>("hamur-switch")
    expect(element.hasAttribute("checked")).toBe(true)
    expect(element.querySelector("hamur-switch-thumb")).not.toBeNull()
    expect(flag.value()).toBe(true)
    element.dispatchEvent(new window.CustomEvent("checkedchange", { detail: { value: false } }))
    expect(flag.value()).toBe(false)
  })

  test("date and date-time: a date input, and a date and time in the site's zone read back as an ISO instant", () => {
    const day = render({ type: "string", format: "date" }, "2026-03-04")
    const date = one<HTMLInputElement>("input")
    expect([date.type, date.value]).toEqual(["date", "2026-03-04"])
    expect(day.value()).toBe("2026-03-04")

    const instant = "2026-03-04T10:30:00.000Z"
    const berlin = { ...ctx(), timeZone: "Europe/Berlin" }
    const moment = render({ type: "string", format: "date-time", description: "When it starts" }, instant, berlin)
    const local = one<HTMLInputElement>("input")
    expect([local.type, local.value]).toEqual(["datetime-local", "2026-03-04T11:30"])
    expect([one("label").textContent, one(".cms-hint").textContent]).toEqual([
      "Field (Europe/Berlin)",
      "When it starts",
    ])
    expect(moment.value()).toBe(instant)
    type(local, "2026-07-01T09:00")
    expect(moment.value()).toBe("2026-07-01T07:00:00.000Z")
    type(local, "")
    expect(moment.value()).toBeUndefined()
    render({ type: "string", format: "date-time" }, instant)
    expect([one("label").textContent, one<HTMLInputElement>("input").value]).toEqual([
      "Field (UTC)",
      "2026-03-04T10:30",
    ])
  })

  test("a stored date and time without an offset is of the site's zone, and stays as it is until another is picked", () => {
    const berlin = { ...ctx(), timeZone: "Europe/Berlin" }
    for (const stored of ["2026-06-01T09:00:00", "2026-06-01 09:00", "2026-06-01T09:00:00.500"]) {
      const moment = render({ type: "string", format: "date-time" }, stored, berlin)
      expect([one<HTMLInputElement>("input").value, moment.value()]).toEqual(["2026-06-01T09:00", stored])
      type(one("input"), "2026-06-01T09:30")
      expect(moment.value()).toBe("2026-06-01T07:30:00.000Z")
    }
  })

  test("a date and time the clocks skip stops the save and says so as the field is left, until another is picked", () => {
    const skipped = "The clocks of Europe/Berlin skip this time; pick another"
    const moment = render({ type: "string", format: "date-time" }, undefined, { ...ctx(), timeZone: "Europe/Berlin" })
    const local = one<HTMLInputElement>("input")
    type(local, "2026-03-29T02:30")
    expect([moment.value(), local.dataset.cmsRefused]).toEqual([undefined, `Field: ${skipped}`])
    expect(doc.body.querySelector(".cms-error")).toBeNull()
    local.dispatchEvent(new window.Event("blur"))
    expect(one(".cms-error").textContent).toBe(skipped)
    type(local, "2026-03-29T03:30")
    expect([local.dataset.cmsRefused, doc.body.querySelector(".cms-error")]).toEqual([undefined, null])
    expect(moment.value()).toBe("2026-03-29T01:30:00.000Z")
  })

  test("select: one of the enum, any JSON value; multi-select: an array of enum", () => {
    const size = render({ enum: ["s", "m", 3] }, "m")
    const select = one<HTMLSelectElement>("select")
    expect([...select.options].map((option) => option.textContent)).toEqual(["—", "s", "m", "3"])
    expect(size.value()).toBe("m")
    select.value = "2"
    expect(size.value()).toBe(3)
    select.value = ""
    expect(size.value()).toBeUndefined()

    const tags = render({ type: "array", items: { enum: ["news", "tips", "jobs"] } }, ["jobs", "news"])
    const many = one<HTMLSelectElement>("select")
    expect(many.multiple).toBe(true)
    expect(tags.value()).toEqual(["jobs", "news"])
    many.options[1]!.selected = true
    expect(tags.value()).toEqual(["news", "tips", "jobs"])
  })

  test("media: the id of a media file", () => {
    const cover = render({ type: "string", "x-hamur-cms": "media" }, "media_1")
    const input = one<HTMLInputElement>("input[data-cms-media]")
    expect(input.value).toBe("media_1")
    type(input, "media_2")
    expect(cover.value()).toBe("media_2")
  })

  test("reference: a select of the collection's entries, which keeps the current id while they load", async () => {
    const author = render(
      { type: "string", "x-hamur-cms": { reference: "authors" } },
      "ada",
      ctx({
        authors: [
          { id: "grace", title: "Grace Hopper" },
          { id: "ada", title: "Ada Lovelace" },
        ],
      }),
    )
    const select = one<HTMLSelectElement>('select[data-cms-reference="authors"]')
    expect(author.value()).toBe("ada")
    await settle()
    expect([...select.options].map((option) => [option.value, option.textContent])).toEqual([
      ["", "—"],
      ["ada", "Ada Lovelace"],
      ["grace", "Grace Hopper"],
    ])
    select.value = "grace"
    expect(author.value()).toBe("grace")
  })

  test("reference: every page of the collection is offered, up to a number the field names when there are more", async () => {
    const sizes: Record<string, number> = { authors: 51, tags: REFERENCES_MAX + 60 }
    const asked: string[] = []
    const api = createApi("/admin", async (url) => {
      asked.push(url)
      const { pathname, searchParams } = new URL(url, "https://a.test")
      const size = sizes[pathname.split("/").at(-1)!]
      if (size === undefined) return Response.json({ message: "No database" }, { status: 503 })
      const from = Number(searchParams.get("cursor") ?? 0)
      const items = Array.from({ length: Math.min(50, size - from) }, (_, index) => ({
        id: `e${from + index}`,
        title: `Entry ${from + index}`,
      }))
      return Response.json({ items, nextCursor: from + 50 < size ? String(from + 50) : null })
    })
    const context = { ...ctx(), references: referencesOf(api) }
    const show = async (collection: string, value?: string) => {
      render({ type: "string", "x-hamur-cms": { reference: collection } }, value, context)
      const { options } = one<HTMLSelectElement>("select")
      for (let i = 0; i < 500 && options.length < 3 && !doc.body.querySelector(".cms-hint"); i++) await settle()
      return options
    }
    const authors = await show("authors", "e50")
    expect([authors.length, authors[1]!.textContent, doc.body.querySelector(".cms-hint")]).toEqual([
      52,
      "Entry 50",
      null,
    ])
    expect(asked).toEqual(["/admin/api/c/authors", "/admin/api/c/authors?cursor=50"])
    expect(await show("tags")).toHaveLength(REFERENCES_MAX + 1)
    expect(one(".cms-hint").textContent).toBe(`Only the ${REFERENCES_MAX} entries of tags changed last are offered`)
    await show("gone", "kept")
    expect(one<HTMLSelectElement>("select").value).toBe("kept")
    expect(one(".cms-hint").textContent).toBe("The entries of gone could not be read: No database")
  })

  test("repeater: the focus stays with the item that moves, and goes to the next one, or to Add, when one is removed", () => {
    const item = { type: "object", properties: { url: { type: "string" } } }
    render({ type: "array", items: item }, [{ url: "/a" }, { url: "/b" }, { url: "/c" }])
    const focused = () => {
      const { activeElement } = doc
      return [activeElement?.closest("li")?.querySelector("input")?.value, activeElement?.textContent]
    }
    const press = (name: string) => {
      const pressed = (doc.activeElement?.closest("li") ?? doc.body).querySelectorAll("button")
      ;[...pressed].find((button) => button.textContent === name)!.click()
      return focused()
    }
    one<HTMLButtonElement>("li button:not([disabled])").focus()
    expect(press("Down")).toEqual(["/a", "Down"])
    expect(press("Down")).toEqual(["/a", "Up"])
    expect(press("Up")).toEqual(["/a", "Up"])
    expect(press("Remove")).toEqual(["/c", "Remove"])
    expect(press("Remove")).toEqual(["/b", "Remove"])
    expect(press("Remove")).toEqual([undefined, "Add Field"])
  })

  test("repeater: sub-forms of the item, moved up and down, removed and added with the item's defaults", () => {
    const item = {
      type: "object",
      properties: { label: { type: "string" }, open: { type: "boolean", default: true } },
      required: ["label", "open"],
    }
    const links = render({ type: "array", items: item }, [{ label: "A" }, { label: "B", open: false }])
    const buttons = (text: string) =>
      [...doc.body.querySelectorAll("button")].filter((button) => button.textContent === text) as HTMLButtonElement[]
    expect(buttons("Up")[0]!.disabled).toBe(true)
    expect(buttons("Down")[1]!.disabled).toBe(true)
    buttons("Down")[0]!.click()
    expect(links.value()).toEqual([
      { label: "B", open: false },
      { label: "A", open: false },
    ])
    buttons("Remove")[0]!.click()
    buttons("Add Field")[0]!.click()
    expect(links.value()).toEqual([
      { label: "A", open: false },
      { label: "", open: true },
    ])
    expect(doc.body.querySelectorAll("ol.cms-repeater > li")).toHaveLength(2)
  })

  test("group: a fieldset of its fields, which keeps the keys its schema does not name", () => {
    const seo = render(
      {
        type: "object",
        properties: { title: { type: "string", title: "SEO title" }, noindex: { type: "boolean" } },
      },
      { title: "Hi", legacy: 7 },
    )
    expect(one("fieldset > legend").textContent).toBe("Field")
    expect([...doc.body.querySelectorAll("label")].map((label) => label.textContent)).toEqual(["SEO title", "noindex"])
    type(one<HTMLInputElement>("input"), "Hello")
    expect(seo.value()).toEqual({ legacy: 7, title: "Hello", noindex: false })
  })

  test("a field the form cannot render shows its value as read-only JSON with the note, and keeps it", () => {
    for (const schema of [
      { anyOf: [{ type: "string" }, { type: "number" }] },
      { $ref: "#/$defs/x" },
      { type: "array", items: { type: "string" } },
      { type: "object" },
      { type: "object", "x-hamur-cms": "markdown" },
      { type: "null" },
    ]) {
      expect(fieldOf(schema).kind).toBe("code")
      const value = { kept: [1, "two"] }
      const field = render(schema, value)
      expect(doc.body.querySelector("input, textarea, select")).toBeNull()
      expect(JSON.parse(one("pre").textContent!)).toEqual(value)
      expect(one(".cms-hint").textContent).toBe(CODE_NOTE)
      expect(field.value()).toBe(value)
    }
  })
})

describe("a value its control cannot show", () => {
  test.each([
    [{ type: "number" }, "3"],
    [{ type: "string" }, 7],
    [{ type: "string", format: "date-time" }, "2026-01-01T10:20:30.000Z"],
    [{ type: "string", format: "date" }, "2026-01-01T10:20"],
    [{ type: "boolean" }, "yes"],
    [{ enum: ["a", "b"] }, "c"],
    [{ type: "object", properties: { a: { type: "string" } } }, "text"],
    [{ type: "array", items: { type: "object", properties: { a: { type: "string" } } } }, "text"],
    [{ type: "array", items: { type: "object", properties: { a: { type: "string" } } } }, ["x", { a: 1 }]],
  ])("%j keeps %j until it is edited", (schema, value) => {
    expect(render(schema, value).value()).toEqual(value)
  })

  test("a number and a time are kept while another field of their group is edited, and read once they are", () => {
    const schema = {
      type: "object",
      properties: { n: { type: "number" }, at: { type: "string", format: "date-time" }, title: { type: "string" } },
    }
    const value = { n: "3", at: "2026-01-01T10:20:30.000Z", title: "a" }
    const group = render(schema, value)
    const [number, , title] = [...doc.body.querySelectorAll("input")]
    type(title!, "b")
    expect(group.value()).toEqual({ ...value, title: "b" })
    type(number!, "4")
    expect(group.value()).toEqual({ ...value, title: "b", n: 4 })
  })
})

test("a value its control cannot show is what was chosen once someone edits it, back to the first choice too", () => {
  const item = { type: "object", properties: { url: { type: "string" } } }
  const press = (name: string) =>
    [...doc.body.querySelectorAll("button")].find((button) => button.textContent === name)!.click()
  const toggle = (value: boolean) =>
    one("hamur-switch").dispatchEvent(new window.CustomEvent("checkedchange", { detail: { value } }) as never)
  const flag = render({ type: "boolean" }, "yes")
  toggle(true)
  toggle(false)
  expect(flag.value()).toBe(false)
  const group = render({ type: "object", properties: { on: { type: "boolean" } } }, "text")
  toggle(true)
  toggle(false)
  expect(group.value()).toEqual({ on: false })
  const list = render({ type: "array", items: item }, "text")
  press("Add Field")
  press("Remove")
  expect(list.value()).toEqual([])
})

test("the issues of a list go to the items that were sent, wherever they were moved since", () => {
  const item = { type: "object", properties: { url: { type: "string" } } }
  const list = render({ type: "array", items: item }, [{ url: "/a" }, { url: "/b" }])
  list.value()
  const press = (name: string) =>
    [...doc.body.querySelectorAll("button")].find((button) => button.textContent === name)!.click()
  press("Down")
  list.refuse([{ message: "No path", path: [0, "url"] }])
  const refused = () =>
    [...doc.body.querySelectorAll("[aria-invalid=true]")].map((at) => (at as HTMLInputElement).value)
  expect(refused()).toEqual(["/a"])
  list.value()
  list.refuse([{ message: "No path", path: [0, "url"] }])
  expect(refused()).toEqual(["/b"])
})

test("a refused value shows each issue beside the field it names, which it describes, until the next answer", () => {
  const text = { type: "string" }
  const links = { type: "array", items: { type: "object", properties: { url: text } } }
  const form = entryForm(
    ctx(),
    { type: "object", properties: { title: text, seo: { type: "object", properties: { image: text } }, links } },
    { title: "Hi", seo: {}, links: [{ url: "/a" }, { url: "b" }] },
  )
  doc.body.replaceChildren(form.element)
  const refused = () =>
    [...doc.body.querySelectorAll("[aria-invalid=true]")].map((input) => [
      (input as HTMLInputElement).value,
      doc.getElementById(input.getAttribute("aria-describedby")!)!.textContent,
      input.closest(".cms-field")!.contains(doc.getElementById(input.getAttribute("aria-describedby")!)),
    ])
  form.refuse([
    { message: "Too short", path: ["title"] },
    { message: "Taken", path: ["title"] },
    { message: "Required", path: ["seo", "image"] },
    { message: "No path", path: ["links", 1, "url"] },
    { message: "Not a field here", path: ["other", 0] },
  ])
  expect(refused()).toEqual([
    ["Hi", "Too short; Taken", true],
    ["", "Required", true],
    ["b", "No path", true],
  ])
  expect(form.element.lastElementChild!.textContent).toBe("other.0: Not a field here")
  form.refuse([
    { message: "No path", path: ["links", "1", "url"] },
    { message: "Too many", path: ["links", "length"] },
  ])
  expect(refused()).toEqual([["b", "No path", true]])
  expect([...doc.body.querySelectorAll(".cms-error")].map((line) => line.textContent).toSorted()).toEqual([
    "No path",
    "length: Too many",
  ])
  form.refuse([{ message: "Not a path", path: ["links"] }])
  expect(refused()).toEqual([])
  expect([...doc.body.querySelectorAll(".cms-error")].map((line) => line.textContent)).toEqual(["Not a path"])
  form.refuse([])
  expect(doc.body.querySelector(".cms-error")).toBeNull()
})

test("the entry form is the schema's fields, labelled by title or key, each with its description", () => {
  const form = entryForm(
    ctx(),
    {
      type: "object",
      properties: {
        title: { type: "string", description: "Shown in the tab" },
        views: { type: "integer" },
        tags: { type: "array", items: { enum: ["a", "b"] } },
      },
      required: ["title"],
    },
    { title: "Hi", views: 3, extra: true },
  )
  doc.body.replaceChildren(form.element)
  expect(doc.body.querySelector("legend")).toBeNull()
  const title = one<HTMLInputElement>("input")
  expect(title.required).toBe(true)
  expect(one(".cms-hint").textContent).toBe("Shown in the tab")
  type(title, "")
  expect(form.value()).toEqual({ extra: true, title: "", views: 3, tags: [] })
})

test("an optional group the entry does not have is left out until one of its fields is changed", () => {
  const link = { type: "object", properties: { href: { type: "string" } }, required: ["href"] }
  const optional = render(link, undefined)
  expect(optional.value()).toBeUndefined()
  type(one("input"), "/a")
  expect(optional.value()).toEqual({ href: "/a" })
  type(one("input"), "")
  expect(optional.value()).toBeUndefined()
  expect(render(link, undefined, ctx(), true).value()).toEqual({ href: "" })
  expect(render(link, { href: "" }).value()).toEqual({ href: "" })
})
