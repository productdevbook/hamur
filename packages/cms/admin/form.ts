import { checkedOf, el } from "./dom.ts"
import type { MediaClient } from "./media-client.ts"
import { mediaPicker } from "./media-picker.ts"
import { emptyOf, fieldOf, type Field, type JsonSchema } from "./schema.ts"

/** What a form reads beside its schema. */
export interface FormContext {
  doc: Document
  /** The entries a reference field may name. */
  references(collection: string): Promise<Array<{ id: string; title: string }>>
  /** The library a media field chooses from; without it the field is the file's id. */
  media?: MediaClient | undefined
}

/** One rendered field: its element and the value it holds now. */
export interface Control {
  element: HTMLElement
  /** `undefined` for an empty field that is not required: the key is left out. */
  value(): unknown
}

export const CODE_NOTE = "This field is edited in code"

type Group = Extract<Field, { kind: "group" }>

let fields = 0
const nextId = () => `cms-field-${++fields}`

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

const labelOf = (schema: JsonSchema, key: string) => (typeof schema.title === "string" ? schema.title : key)

/** A label, the control and the schema's `description`. */
function labelled(ctx: FormContext, id: string, label: string, schema: JsonSchema, control: HTMLElement): HTMLElement {
  const { doc } = ctx
  return el(doc, "div", { class: "cms-field" }, [
    el(doc, "label", { for: id }, [label]),
    control,
    ...(typeof schema.description === "string" ? [el(doc, "p", { class: "cms-hint" }, [schema.description])] : []),
  ])
}

const twoDigits = (value: number) => String(value).padStart(2, "0")

/** An ISO date as `datetime-local` shows it, in the browser's time zone. */
function localDateTime(value: unknown): string {
  if (typeof value !== "string") return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  return `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}T${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`
}

/** A text, number, date or media field: one native input in `<hamur-input>`. */
function inputControl(
  ctx: FormContext,
  id: string,
  field: Field,
  schema: JsonSchema,
  value: unknown,
  required: boolean,
) {
  const input = ctx.doc.createElement("input")
  input.id = id
  input.required = required
  if (field.kind === "number") {
    input.type = "number"
    input.step = field.integer ? "1" : "any"
    if (typeof schema.minimum === "number") input.min = String(schema.minimum)
    if (typeof schema.maximum === "number") input.max = String(schema.maximum)
    input.value = typeof value === "number" ? String(value) : ""
  } else if (field.kind === "date") {
    input.type = field.time ? "datetime-local" : "date"
    input.value = field.time ? localDateTime(value) : typeof value === "string" ? value.slice(0, 10) : ""
  } else {
    input.type = "text"
    if (typeof schema.maxLength === "number") input.maxLength = schema.maxLength
    if (field.kind === "media") input.dataset.cmsMedia = ""
    input.value = typeof value === "string" ? value : ""
  }
  const read = (): unknown => {
    if (input.value === "") return required && field.kind !== "number" && field.kind !== "date" ? "" : undefined
    if (field.kind === "number") {
      const number = Number(input.value)
      return Number.isFinite(number) ? number : undefined
    }
    if (field.kind === "date" && field.time) {
      const date = new Date(input.value)
      return Number.isNaN(date.getTime()) ? undefined : date.toISOString()
    }
    return input.value
  }
  return { element: el(ctx.doc, "hamur-input", {}, [input]), value: read }
}

function textareaControl(ctx: FormContext, id: string, value: unknown, required: boolean): Control {
  const area = ctx.doc.createElement("textarea")
  area.id = id
  area.required = required
  area.rows = 6
  area.value = typeof value === "string" ? value : ""
  return { element: area, value: () => (area.value === "" && !required ? undefined : area.value) }
}

function switchControl(ctx: FormContext, id: string, value: unknown): Control {
  let checked = value === true
  const element = el(ctx.doc, "hamur-switch", { id, ...(checked ? { checked: "" } : {}) }, [
    el(ctx.doc, "hamur-switch-thumb"),
  ])
  element.addEventListener("checkedchange", (event) => void (checked = checkedOf(event)))
  return { element, value: () => checked }
}

/** A `<select>` of the enum; its options' values are their indexes, so any JSON value is an option. */
function selectControl(
  ctx: FormContext,
  id: string,
  options: unknown[],
  value: unknown,
  required: boolean,
  multiple: boolean,
) {
  const select = ctx.doc.createElement("select")
  select.id = id
  select.multiple = multiple
  select.required = required
  const chosen = multiple ? (Array.isArray(value) ? value : []) : [value]
  if (!multiple && !required) select.append(el(ctx.doc, "option", { value: "" }, ["—"]))
  options.forEach((option, index) => {
    const item = el(ctx.doc, "option", { value: String(index) }, [String(option)]) as HTMLOptionElement
    item.selected = chosen.some((one) => same(one, option))
    select.append(item)
  })
  const read = () => {
    const picked = [...select.selectedOptions]
      .filter((item) => item.value !== "")
      .map((item) => options[Number(item.value)])
    return multiple ? picked : picked[0]
  }
  return { element: select, value: read }
}

/** The entries of `collection`, read when the field renders; the current id stays an option while they load. */
function referenceControl(
  ctx: FormContext,
  id: string,
  collection: string,
  value: unknown,
  required: boolean,
): Control {
  const select = ctx.doc.createElement("select")
  select.id = id
  select.required = required
  select.dataset.cmsReference = collection
  select.append(el(ctx.doc, "option", { value: "" }, ["—"]))
  if (typeof value === "string" && value !== "") select.append(el(ctx.doc, "option", { value }, [value]))
  select.value = typeof value === "string" ? value : ""
  void ctx.references(collection).then((entries) => {
    for (const entry of entries) {
      const known = [...select.options].find((option) => option.value === entry.id)
      if (known) known.textContent = entry.title
      else select.append(el(ctx.doc, "option", { value: entry.id }, [entry.title]))
    }
  })
  return { element: select, value: () => (select.value === "" ? undefined : select.value) }
}

/** The AST of a rich text field as JSON text; text that does not parse keeps the last value that did, and says why. */
function markdownControl(ctx: FormContext, id: string, value: unknown): Control {
  let current = value
  const area = ctx.doc.createElement("textarea")
  area.id = id
  area.rows = 10
  area.dataset.cmsMarkdown = ""
  area.value = value === undefined ? "" : JSON.stringify(value, null, 2)
  const error = el(ctx.doc, "p", { class: "cms-error", role: "alert" })
  area.addEventListener("input", () => {
    if (area.value.trim() === "") {
      current = undefined
      error.textContent = ""
      return
    }
    try {
      current = JSON.parse(area.value)
      error.textContent = ""
    } catch (cause) {
      error.textContent = `Not valid JSON: ${(cause as Error).message}`
    }
  })
  return { element: el(ctx.doc, "div", {}, [area, error]), value: () => current }
}

/** A field the form cannot render: its value as read-only JSON, kept as it is. */
function codeControl(ctx: FormContext, id: string, value: unknown): Control {
  const element = el(ctx.doc, "div", { class: "cms-code" }, [
    el(ctx.doc, "pre", { id, tabindex: "0" }, [value === undefined ? "" : JSON.stringify(value, null, 2)]),
    el(ctx.doc, "p", { class: "cms-hint" }, [CODE_NOTE]),
  ])
  return { element, value: () => value }
}

/** A fieldset of the group's fields; keys of `value` the schema does not name are kept as they are. */
function groupControl(ctx: FormContext, field: Group, value: unknown, legend?: string): Control {
  const data = isObject(value) ? value : {}
  const children = field.properties.map(
    ([key, schema]) =>
      [key, fieldControl(ctx, schema, data[key], labelOf(schema, key), field.required.includes(key))] as const,
  )
  const element = el(ctx.doc, "fieldset", { class: "cms-group" }, [
    ...(legend === undefined ? [] : [el(ctx.doc, "legend", {}, [legend])]),
    ...children.map(([, child]) => child.element),
  ])
  const named = new Set(field.properties.map(([key]) => key))
  const read = () => {
    const result: Record<string, unknown> = Object.fromEntries(Object.entries(data).filter(([key]) => !named.has(key)))
    for (const [key, child] of children) {
      const next = child.value()
      if (next !== undefined) result[key] = next
    }
    return result
  }
  return { element, value: read }
}

/** A list of sub-forms of `item`, each moved up or down or removed, and one added at the end. */
function repeaterControl(ctx: FormContext, label: string, item: JsonSchema, value: unknown): Control {
  const { doc } = ctx
  const group = fieldOf(item) as Group
  const list = el(doc, "ol", { class: "cms-repeater" })
  let items: Control[] = []
  const render = () => {
    list.replaceChildren(
      ...items.map((control, index) => {
        const move = (to: number) => () => {
          ;[items[index], items[to]] = [items[to]!, items[index]!]
          render()
        }
        const actions = el(doc, "div", { class: "cms-actions" }, [
          itemButton("Up", move(index - 1), index === 0),
          itemButton("Down", move(index + 1), index === items.length - 1),
          itemButton("Remove", () => {
            items = items.filter((_, other) => other !== index)
            render()
          }),
        ])
        return el(doc, "li", {}, [control.element, actions])
      }),
    )
  }
  const itemButton = (text: string, run: () => void, disabled = false) => {
    const native = el(doc, "button", { type: "button", ...(disabled ? { disabled: "" } : {}) }, [text])
    native.addEventListener("click", run)
    return native
  }
  const add = (initial: unknown) => groupControl(ctx, group, initial, label)
  items = (Array.isArray(value) ? value : []).map(add)
  render()
  const more = itemButton(`Add ${label}`, () => {
    items.push(add(emptyOf(item)))
    render()
  })
  return { element: el(doc, "div", { class: "cms-field" }, [list, more]), value: () => items.map((one) => one.value()) }
}

/** The control of one field of `schema`, holding `value`. */
export function fieldControl(
  ctx: FormContext,
  schema: JsonSchema,
  value: unknown,
  label: string,
  required = false,
): Control {
  const field = fieldOf(schema)
  const id = nextId()
  switch (field.kind) {
    case "group":
      return groupControl(ctx, field, value, label)
    case "repeater":
      return repeaterControl(ctx, label, field.item, value)
    case "text":
    case "number":
    case "date":
    case "media": {
      const control =
        field.kind === "media" && ctx.media
          ? mediaPicker(ctx.doc, ctx.media, { id, value, required })
          : inputControl(ctx, id, field, schema, value, required)
      return { element: labelled(ctx, id, label, schema, control.element), value: control.value }
    }
    default: {
      const control =
        field.kind === "textarea"
          ? textareaControl(ctx, id, value, required)
          : field.kind === "boolean"
            ? switchControl(ctx, id, value)
            : field.kind === "select" || field.kind === "multiselect"
              ? selectControl(ctx, id, field.options, value, required, field.kind === "multiselect")
              : field.kind === "reference"
                ? referenceControl(ctx, id, field.collection, value, required)
                : field.kind === "markdown"
                  ? markdownControl(ctx, id, value)
                  : codeControl(ctx, id, value)
      return { element: labelled(ctx, id, label, schema, control.element), value: control.value }
    }
  }
}

/** The form of an entry's `data` from its collection's JSON Schema; a schema that is no object of fields shows the data as JSON. */
export function entryForm(ctx: FormContext, schema: JsonSchema, data: Record<string, unknown>): Control {
  const field = fieldOf(schema)
  if (field.kind === "group") return groupControl(ctx, field, data)
  const id = nextId()
  const control = codeControl(ctx, id, data)
  return { element: labelled(ctx, id, "Data", schema, control.element), value: control.value }
}
