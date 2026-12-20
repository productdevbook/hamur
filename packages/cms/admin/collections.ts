import { isForm } from "../src/form.ts"
import { collectionLabel } from "../src/label.ts"
import type { ListedCollection } from "../src/server/admin/api.ts"
import { segment, type AdminApi } from "./api.ts"
import { button, checkedOf, el } from "./dom.ts"
import type { Extensions } from "./extensions.ts"
import type { JsonSchema } from "./schema.ts"

export interface CollectionsContext {
  doc: Document
  api: AdminApi
  /** Whether the user may make, change and delete collections: `Cms::collections`. */
  editable: boolean
  /** On the admin deployment of a static site, whose files everyone reads. */
  separate?: boolean
  /** The field types of the extensions, each with the schema a new field of it starts from. */
  kinds?: Extensions["kinds"] | undefined
  /** Called with the collections the site has, once they are read. */
  listed?(collections: readonly ListedCollection[]): void
  /** How many collections were saved or deleted in this window; a list read while it changes is older than the write and is read again. */
  writes?(): number
  /** Called with a collection once it is saved, for the navigation and the pages that list them. */
  saved?(collection: ListedCollection): void
  /** Called with the name of a collection once it is deleted. */
  removed?(name: string): void
  /** Asks before a delete; `confirm` of the window by default. */
  confirm?(question: string): boolean
}

type Kinds = ReadonlyArray<readonly [kind: string, label: string, schema: JsonSchema]>

/** The kinds of field a collection takes, each with the schema a new field of it starts from. */
const KINDS: Kinds = [
  ["text", "Text", { type: "string", maxLength: 200 }],
  ["textarea", "Long text", { type: "string", "x-hamur-cms": "textarea" }],
  ["markdown", "Rich text", { type: "array", "x-hamur-cms": "markdown" }],
  ["number", "Number", { type: "number" }],
  ["integer", "Whole number", { type: "integer" }],
  ["boolean", "Yes or no", { type: "boolean" }],
  ["date", "Date", { type: "string", format: "date" }],
  ["date-time", "Date and time", { type: "string", format: "date-time" }],
  ["select", "Select", { enum: [] }],
  ["multiselect", "Multi-select", { type: "array", items: { enum: [] } }],
  ["media", "Media", { type: "string", "x-hamur-cms": "media" }],
  ["reference", "Reference", { type: "string", "x-hamur-cms": { reference: "" } }],
  ["repeater", "Repeater", { type: "array", items: { type: "object", properties: {} } }],
  ["group", "Group", { type: "object", properties: {} }],
  ["json", "JSON Schema", { type: "string" }],
]

const READERS: ReadonlyArray<[read: NonNullable<ListedCollection["read"]>, label: string]> = [
  ["everyone", "Everyone"],
  ["signedIn", "Signed-in users"],
  ["policy", "Whom the policies allow"],
]
const READERS_HELP = [
  "Signed-in users are all people with an account on this site's address, not its members alone.",
  "A file does not become private with the collection that shows it: a file of the media library stays open to anyone who has its address.",
]

/** The kinds of the CMS a form does not take: a visitor has no library, no entries and no time zone of the site. */
const NOT_IN_FORMS: readonly string[] = ["markdown", "date-time", "media", "reference", "repeater", "group"]

/** What a collection made here starts as. */
const NEW = {
  collection: {
    type: "page" as const,
    singleton: false,
    schema: { type: "object", properties: { title: { type: "string", maxLength: 200 } }, required: [] },
  },
  form: {
    type: "data" as const,
    singleton: false,
    schema: {
      type: "object",
      "x-hamur-cms": "form",
      properties: {
        email: { type: "string", maxLength: 200, title: "Email" },
        message: { type: "string", "x-hamur-cms": "textarea", title: "Message" },
      },
      required: ["message"],
    },
  },
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** Whether `value` is an `enum` the lines of a text area keep: trimmed strings of one line, none of them empty. */
const isLines = (value: unknown): value is string[] =>
  Array.isArray(value) &&
  value.every((item) => typeof item === "string" && item !== "" && item === item.trim() && !/[\r\n]/.test(item))

/** The trimmed text of `input`, or `stored` as it is while the input still shows it as `untouched`. */
const textOf =
  (input: HTMLInputElement, stored: string, untouched = input.value): (() => string) =>
  () =>
    input.value === untouched ? stored : input.value.trim()

const EXTENDED = "extension:"
/** The kind of a field type of an extension, which may have the name of one of `KINDS`. */
const extended = (type: unknown) => `${EXTENDED}${type}`
/** Whether a form takes the kind; a page of the site has no script of the extensions, so none of theirs. */
const isInForms = (kind: string) => !NOT_IN_FORMS.includes(kind) && !kind.startsWith(EXTENDED)

/** The kind of `kinds` that `schema` is edited as; one its form has no control for is edited as JSON. */
function kindOf(schema: JsonSchema, kinds: Kinds): string {
  const { type, format } = schema
  const cms = schema["x-hamur-cms"]
  if (typeof cms === "string" && kinds.some(([kind]) => kind === extended(cms))) return extended(cms)
  if (schema.enum !== undefined) return isLines(schema.enum) && type === undefined ? "select" : "json"
  if (isRecord(cms)) return type === "string" && typeof cms.reference === "string" ? "reference" : "json"
  if (cms === "markdown") return type === "array" ? "markdown" : "json"
  if (cms !== undefined) return type === "string" && (cms === "textarea" || cms === "media") ? cms : "json"
  if (type === "string") return format === "date" || format === "date-time" ? format : "text"
  if (type === "number" || type === "integer" || type === "boolean") return type
  if (type === "object") return isRecord(schema.properties) ? "group" : "json"
  if (type !== "array" || !isRecord(schema.items)) return "json"
  if (schema.items.enum !== undefined) return isLines(schema.items.enum) ? "multiselect" : "json"
  return schema.items.type === "object" && isRecord(schema.items.properties) ? "repeater" : "json"
}

interface FieldsEditor {
  element: HTMLElement
  /** `properties` and `required` of the object, or the problem of a field left without a name or with one used twice. */
  value(): { properties: Record<string, unknown>; required: string[] } | { problem: string }
}

/** The fields of one object, one line each: name, kind, label, whether it is required, and what its kind needs. */
function fieldsEditor(doc: Document, schema: JsonSchema, kinds: Kinds): FieldsEditor {
  type Line = {
    element: HTMLElement
    name(): string
    required(): boolean
    value(): JsonSchema | { problem: string }
  }
  const lines: Line[] = []
  const list = el(doc, "ol", { class: "cms-repeater" })
  const draw = () => list.replaceChildren(...lines.map(({ element }) => element))

  const add = (field: string, given: JsonSchema, needed: boolean): void => {
    const input = (label: string, value: string) =>
      el(doc, "input", { type: "text", "aria-label": label, placeholder: label, value }) as HTMLInputElement
    const name = input("Field name", field)
    const nameOf = textOf(name, field)
    const title = typeof given.title === "string" ? given.title : ""
    const label = input("Label", title)
    const labelOf = textOf(label, title)
    const kind = el(doc, "select", { "aria-label": "Kind" }) as HTMLSelectElement
    for (const [value, text] of kinds)
      if (!isForm(schema) || isInForms(value)) kind.append(el(doc, "option", { value }, [text]))
    let base = given
    kind.value = kindOf(given, kinds)
    let required = needed
    const box = el(doc, "hamur-checkbox", { "aria-label": "Required", ...(needed ? { "data-checked": "" } : {}) }, [
      el(doc, "hamur-checkbox-indicator"),
    ])
    ;(box as HTMLElement & { checked?: boolean }).checked = needed
    box.addEventListener("checkedchange", (event) => void (required = checkedOf(event)))
    const more = el(doc, "div", { class: "cms-group" })
    let own: () => JsonSchema | { problem: string } = () => base

    const detail = () => {
      const area = (text: string, value: string) =>
        el(doc, "textarea", { "aria-label": text, placeholder: text }, [value]) as HTMLTextAreaElement
      const optionsOf = (holder: JsonSchema) => {
        const options = area("Options, one per line", isLines(holder.enum) ? holder.enum.join("\n") : "")
        more.replaceChildren(options)
        return () => ({
          ...holder,
          enum: options.value
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean),
        })
      }
      const objectOf = (holder: JsonSchema) => {
        const inside = fieldsEditor(doc, holder, kinds)
        more.replaceChildren(inside.element)
        return () => {
          const value = inside.value()
          return "problem" in value ? value : { ...holder, ...value }
        }
      }
      const itemsOf = (edited: () => JsonSchema | { problem: string }) => () => {
        const items = edited()
        return typeof items.problem === "string" ? items : { ...base, items }
      }
      more.replaceChildren()
      own = () => base
      if (kind.value === "select") own = optionsOf(base)
      else if (kind.value === "multiselect") own = itemsOf(optionsOf(base.items as JsonSchema))
      else if (kind.value === "group") own = objectOf(base)
      else if (kind.value === "repeater") own = itemsOf(objectOf(base.items as JsonSchema))
      else if (kind.value === "reference") {
        const { reference } = base["x-hamur-cms"] as { reference: string }
        const target = input("Collection", reference)
        const targetOf = textOf(target, reference)
        more.replaceChildren(el(doc, "hamur-input", {}, [target]))
        own = () => ({ ...base, "x-hamur-cms": { reference: targetOf() } })
      } else if (kind.value === "json") {
        const code = area("JSON Schema", JSON.stringify(base, null, 2))
        more.replaceChildren(code)
        own = () => {
          try {
            const value: unknown = JSON.parse(code.value)
            if (isRecord(value)) return value
          } catch {}
          return { problem: `the field ${JSON.stringify(name.value)} is not a JSON object` }
        }
      }
    }
    kind.addEventListener("change", () => {
      const fresh = kinds.find(([value]) => value === kind.value)![2]
      base = { ...(kind.value === "json" ? base : structuredClone(fresh)) }
      detail()
    })
    detail()

    const line: Line = {
      name: nameOf,
      required: () => required,
      value: () => {
        const value = own()
        if (typeof value.problem === "string") return value as { problem: string }
        const { title: _, ...rest } = value as JsonSchema
        return labelOf() === "" ? rest : { ...rest, title: labelOf() }
      },
      element: el(doc, "li", {}, [
        el(doc, "div", { class: "cms-actions" }, [
          el(doc, "hamur-input", {}, [name]),
          kind,
          el(doc, "hamur-input", {}, [label]),
          box,
          "Required",
          button(doc, "Remove", () => {
            lines.splice(lines.indexOf(line), 1)
            draw()
          }).element,
        ]),
        more,
      ]),
    }
    lines.push(line)
    draw()
  }

  const required = Array.isArray(schema.required) ? schema.required : []
  for (const [name, field] of Object.entries(isRecord(schema.properties) ? schema.properties : {}))
    if (isRecord(field)) add(name, field, required.includes(name))
  return {
    element: el(doc, "div", {}, [
      list,
      button(doc, "Add field", () => add("", structuredClone(KINDS[0]![2]), false)).element,
    ]),
    value() {
      const properties: Record<string, unknown> = {}
      for (const line of lines) {
        const name = line.name()
        if (name === "") return { problem: "Every field needs a name" }
        if (Object.hasOwn(properties, name)) return { problem: `Two fields are named ${JSON.stringify(name)}` }
        const value = line.value()
        if (typeof value.problem === "string") return { problem: value.problem }
        Object.defineProperty(properties, name, { value, enumerable: true })
      }
      return {
        properties,
        required: lines.filter((line) => line.required()).map((line) => line.name()),
      }
    },
  }
}

/** The collections of the site: the app's, shown only, and those made here, each with its type, its fields and whether it has one entry. */
export function collectionsPage(ctx: CollectionsContext): { element: HTMLElement; loaded: Promise<void> } {
  const {
    doc,
    api,
    editable,
    separate = false,
    confirm = (question: string) => doc.defaultView!.confirm(question),
  } = ctx
  const list = el(doc, "div")
  const notice = el(doc, "p", { class: "cms-notice", role: "status" })
  const kinds: Kinds = [
    ...KINDS,
    ...(ctx.kinds ?? []).map(([type, label, schema]) => [extended(type), label, schema] as const),
  ]

  const show = (collection: ListedCollection) => {
    const { name } = collection
    let { schema } = collection
    let label = collectionLabel(collection)
    const title = el(doc, "span", {}, [label])
    const labelInput = el(doc, "input", {
      type: "text",
      "aria-label": "Collection label",
      placeholder: name,
      value: typeof schema.title === "string" ? schema.title : "",
    }) as HTMLInputElement
    let titleOf = textOf(labelInput, typeof schema.title === "string" ? schema.title : "")
    let version = collection.version ?? 0
    const type = el(doc, "select", { "aria-label": "Type" }) as HTMLSelectElement
    type.append(el(doc, "option", { value: "page" }, ["Pages"]), el(doc, "option", { value: "data" }, ["Data"]))
    type.value = collection.type
    let { singleton } = collection
    const single = el(
      doc,
      "hamur-checkbox",
      { "aria-label": "One entry", ...(singleton ? { "data-checked": "" } : {}) },
      [el(doc, "hamur-checkbox-indicator")],
    )
    ;(single as HTMLElement & { checked?: boolean }).checked = singleton
    single.addEventListener("checkedchange", (event) => void (singleton = checkedOf(event)))
    let stored = collection.read ?? "everyone"
    let read = stored
    const readers = el(doc, "select", { "aria-label": "Who may read" }) as HTMLSelectElement
    for (const [value, text] of READERS) readers.append(el(doc, "option", { value }, [text]))
    readers.value = read
    readers.addEventListener("change", () => void (read = readers.value as typeof read))
    const fields = fieldsEditor(doc, schema, kinds)
    const message = el(doc, "p", { class: "cms-notice", role: "status" })
    const save = async () => {
      const value = fields.value()
      if ("problem" in value) {
        message.textContent = value.problem
        return
      }
      const { title: _, ...rest } = schema
      const given = titleOf()
      const typed = labelInput.value
      const changed = {
        type: type.value as ListedCollection["type"],
        singleton,
        schema: { ...rest, ...value, ...(given === "" ? {} : { title: given }) },
      }
      const asked = read
      const answer = await api.send<{ version: number; notice?: string }>("PATCH", `collections/${segment(name)}`, {
        version,
        ...changed,
        ...(asked === stored ? {} : { read: asked }),
      })
      message.textContent = answer.ok ? ["Saved", answer.data.notice].filter(Boolean).join(". ") : answer.message
      if (!answer.ok) return
      stored = asked
      version = answer.data.version
      schema = changed.schema
      titleOf = textOf(labelInput, given, typed)
      label = collectionLabel({ name, schema })
      title.textContent = label
      ctx.saved?.({ name, app: false, version, ...changed, read: asked })
    }
    const remove = async () => {
      const question = isForm(schema)
        ? `Delete the form ${label}? Its messages must be gone already.`
        : `Delete the collection ${label}? Its entries must be gone already.`
      if (!confirm(question)) return
      const answer = await api.send<{ name: string }>("DELETE", `collections/${segment(name)}`, { version })
      if (!answer.ok) {
        message.textContent = answer.message
        return
      }
      section.remove()
      ctx.removed?.(name)
    }
    const form = el(doc, "div", {}, [
      el(doc, "div", { class: "cms-actions" }, [
        el(doc, "hamur-input", {}, [labelInput]),
        ...(isForm(schema) ? ["A form"] : [type, single, "One entry (a singleton)"]),
      ]),
      ...(isForm(schema)
        ? []
        : [
            el(doc, "div", { class: "cms-actions", ...(separate ? { inert: "" } : {}) }, ["Who may read", readers]),
            ...READERS_HELP.map((text) => el(doc, "p", { class: "cms-hint" }, [text])),
          ]),
      fields.element,
      ...(collection.app || !editable
        ? []
        : [
            el(doc, "div", { class: "cms-actions" }, [
              button(doc, "Save", () => void save()).element,
              button(doc, "Delete", () => void remove()).element,
            ]),
          ]),
    ])
    if (collection.app || !editable) form.setAttribute("inert", "")
    const section = el(doc, "section", { class: "cms-group", "data-collection": name }, [
      el(doc, "h2", {}, [title, " ", el(doc, "code", {}, [name])]),
      ...(collection.app
        ? [el(doc, "p", { class: "cms-notice" }, ["A collection of the app, defined in content.config.ts"])]
        : []),
      form,
      message,
    ])
    list.append(section)
  }

  const name = el(doc, "input", {
    name: "name",
    type: "text",
    "aria-label": "Collection name",
    placeholder: "Collection name",
    required: "",
  }) as HTMLInputElement
  const create = el(doc, "form", { class: "cms-filters" }, [
    el(doc, "hamur-input", {}, [name]),
    el(doc, "button", { type: "submit" }, ["New collection"]),
    button(doc, "New form", () => void make(NEW.form)).element,
  ])
  create.addEventListener("submit", (event) => {
    event.preventDefault()
    void make(NEW.collection)
  })
  async function make(starting: Pick<ListedCollection, "type" | "singleton" | "schema">): Promise<void> {
    const asked = name.value
    await loaded
    const made = structuredClone(starting)
    const answer = await api.send<{ name: string; version: number }>("POST", "collections", {
      name: asked,
      ...made,
    })
    notice.textContent = answer.ok ? "" : answer.message
    if (!answer.ok) return
    if (name.value === asked) name.value = ""
    const collection = { ...made, ...answer.data, app: false }
    show(collection)
    ctx.saved?.(collection)
  }

  const load = async (): Promise<void> => {
    const before = ctx.writes?.()
    const answer = await api.get<{ items: ListedCollection[] }>("collections")
    if (!answer.ok) return void (notice.textContent = answer.message)
    if (ctx.writes?.() !== before) return load()
    answer.data.items.forEach(show)
    ctx.listed?.(answer.data.items)
  }
  const loaded = load()
  return {
    element: el(doc, "section", { class: "cms-page" }, [
      el(doc, "h1", {}, ["Collections"]),
      ...(editable ? [create] : []),
      notice,
      list,
    ]),
    loaded,
  }
}
