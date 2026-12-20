import type { MdNode, MdRoot } from "hamur/markdown"
import type { AdminBlock } from "../src/server/admin/types.ts"
import { momentsAt } from "../src/time-zone.ts"
import type { Answer, Issue } from "./api.ts"
import { momentField, shownZone } from "./dates.ts"
import { checkedOf, el } from "./dom.ts"
import type { EditedBody } from "./edited.ts"
import type { Extensions } from "./extensions.ts"
import type { MediaClient } from "./media-client.ts"
import { mediaPicker } from "./media-picker.ts"
import { customType, emptyOf, fieldOf, type Field, type JsonSchema } from "./schema.ts"
import { documentEditor } from "./source.ts"

/** What a form reads beside its schema. */
export interface FormContext {
  doc: Document
  /** The entries a reference field may name; of a collection with more than `REFERENCES_MAX`, at least one more than that. */
  references(collection: string): Promise<Array<{ id: string; title: string }>>
  /** The site's time zone, in which a date and time is shown and picked; UTC without one. */
  timeZone?: string | undefined
  /** The library a media field chooses from; without it the field is the file's id. */
  media?: MediaClient | undefined
  /** The components a rich text field offers as blocks. */
  blocks?: readonly AdminBlock[]
  /** The extensions of the site, whose field types the form renders. */
  extensions?: Extensions | undefined
  /** The nodes of a Markdown source; without it a source is read-only. */
  readMarkdown?: ((markdown: string) => Promise<Answer<{ body: MdRoot }>>) | undefined
  /** Each document of the form adds how the source it shows is read to its end, and whether it is. */
  sources?: Set<{ read(): Promise<void>; isRead(): boolean }>
}

/** An element and the value it holds now. */
export interface Input {
  element: HTMLElement
  /** `undefined` for an empty field that is not required: the key is left out. */
  value(): unknown
}

/** One rendered field. */
export interface Control extends Input {
  /** Shows each issue of its value beside the field the path names, in place of those shown before; an empty list shows none. */
  refuse(issues: readonly Issue[]): void
}

/** The form of an entry's `data`. */
export interface EntryForm extends Control {
  /** Puts another value into the field `name`, as if the form had opened with it; the element that shows the field now, if one does. */
  put(name: string, value: unknown): HTMLElement | undefined
}

/** A text of a document that is not in a list, a quote or another block. */
export interface DocumentText {
  id: number
  inline: readonly MdNode[]
}

/** The control of a Markdown document; one it shows as JSON has no `texts`. */
export interface DocumentControl extends Control {
  texts?: {
    /** The text the child `index` of the document is, `undefined` for any other block. */
    at(index: number): DocumentText | undefined
    /** Puts `inline` into the text `id`, as typing there does; nothing when it is gone. */
    put(id: number, inline: MdNode[]): void
    /** Moves the focus to the block the child `index` is. */
    focus(index: number): void
    /** Puts another document in place of this one, as one step that undo takes back. */
    replace(document: MdRoot | undefined): void
    /** A copy to work in elsewhere: until its end the blocks show nothing new of others; `renewed` is told when the body is another document. */
    copy(renewed: () => void): DocumentCopy
    /** Goes on with the document `body`, which starts with `value`; with `isKept` what is typed here and not in it goes into it. */
    attach(body: EditedBody, value: MdRoot | undefined, isKept: boolean): void
    /** Others changed the body; when `isNew` no step made before can be undone in it. */
    changed(isNew: boolean): void
    /** Others came, left or moved their caret. */
    moved(): void
  }
}

/** The document as it was when the copy was made, with what was written in the copy since. */
export interface DocumentCopy {
  value(): MdRoot | undefined
  /** Makes the copy say this: what differs goes into the document, beside what others did there. All of it is one step to undo. */
  write(document: MdRoot | undefined): void
  /** Whether others changed the document meanwhile. */
  isBehind(): boolean
  end(): void
}

/** The most entries a reference field offers. */
export const REFERENCES_MAX = 1000

export const CODE_NOTE = "This field is edited in code"
/** The note of a field whose type no extension of the site renders, such as one that was removed. */
export const typeNote = (type: string): string =>
  `No extension of this site has the field type "${type}"; the value is kept as it is`

type Group = Extract<Field, { kind: "group" }>

let fields = 0
const nextId = () => `cms-field-${++fields}`

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** The issues at `key`, as those of the value there; a schema may write the index of an item as a string. */
export const issuesAt = (issues: readonly Issue[], key: string | number): Issue[] =>
  issues
    .filter(({ path }) => path.length > 0 && String(path[0]) === String(key))
    .map(({ message, path }) => ({ message, path: path.slice(1) }))

/** The `refuse` of a control that shows its issues in one line at the end of `host`, which describes `native`. */
export function refusalLine(doc: Document, host: HTMLElement, native?: Element | null): Control["refuse"] {
  let line: HTMLElement | undefined
  return (issues) => {
    line?.remove()
    line = undefined
    native?.removeAttribute("aria-invalid")
    native?.removeAttribute("aria-describedby")
    if (!issues.length) return
    const id = nextId()
    const texts = issues.map(({ message, path }) => (path.length ? `${path.join(".")}: ${message}` : message))
    line = el(doc, "p", { class: "cms-error", id }, [texts.join("; ")])
    host.append(line)
    native?.setAttribute("aria-invalid", "true")
    native?.setAttribute("aria-describedby", id)
  }
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** `control`, whose value is `value` as it was until someone edits it, since an input cannot show every value it is given. */
function unchanged<T extends Input>(control: T, value: unknown): T {
  if (value === undefined) return control
  const first = control.value()
  let isEdited = false
  // A switch's change does not bubble, so a group sees it as it goes down.
  for (const name of ["input", "change", "checkedchange"])
    control.element.addEventListener(name, () => void (isEdited = true), { capture: true })
  return {
    ...control,
    value: () => {
      const now = control.value()
      return !isEdited && same(now, first) ? value : now
    },
  }
}

const labelOf = (schema: JsonSchema, key: string) => (typeof schema.title === "string" ? schema.title : key)

/** A label, the control and the schema's `description`. */
function labelled(ctx: FormContext, id: string, label: string, schema: JsonSchema, control: Input): Control {
  const { doc } = ctx
  const element = el(doc, "div", { class: "cms-field" }, [
    el(doc, "label", { for: id }, [label]),
    control.element,
    ...(typeof schema.description === "string" ? [el(doc, "p", { class: "cms-hint" }, [schema.description])] : []),
  ])
  return { element, value: control.value, refuse: refusalLine(doc, element, element.querySelector(`#${id}`)) }
}

/** A date and time without an offset, which is of the site's zone. */
const WALL = /^\d{4}-\d\d-\d\d[T ]\d\d:\d\d(?::\d\d(?:\.\d+)?)?$/
const storedMoment = (value: unknown, zone: string): Date | undefined => {
  if (typeof value !== "string") return undefined
  if (WALL.test(value)) return momentsAt(value.slice(0, 16).replace(" ", "T"), zone)[0]
  const moment = new Date(value)
  return Number.isNaN(moment.getTime()) ? undefined : moment
}

/** A date and time in the site's zone, which its label names. One the clocks skip or that is not whole stops the save until it is another. */
function momentControl(
  ctx: FormContext,
  id: string,
  label: string,
  schema: JsonSchema,
  value: unknown,
  required: boolean,
): Control {
  const zone = shownZone(ctx.timeZone)
  const field = momentField(ctx.doc, id, label, zone)
  const { element, native, refuse } = field
  native.required = required
  const stored = storedMoment(value, zone)
  if (stored) field.set(stored)
  if (typeof schema.description === "string")
    element.append(el(ctx.doc, "p", { class: "cms-hint" }, [schema.description]))
  const check = () => {
    const problem = field.problem()
    if (problem === undefined) delete native.dataset.cmsRefused
    else native.dataset.cmsRefused = `${label}: ${problem}`
    return problem
  }
  for (const name of ["input", "change"]) element.addEventListener(name, check)
  native.addEventListener("blur", () => {
    const message = check()
    if (message !== undefined) refuse([{ path: [], message }])
  })
  return { element, refuse, value: () => (field.isChanged() ? field.picked()?.toISOString() : value) }
}

/** A text, number, day or media field: one native input in `<hamur-input>`. */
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
    input.type = "date"
    input.value = typeof value === "string" ? value.slice(0, 10) : ""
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
    return input.value
  }
  return { element: el(ctx.doc, "hamur-input", {}, [input]), value: read }
}

function textareaControl(ctx: FormContext, id: string, value: unknown, required: boolean): Input {
  const area = ctx.doc.createElement("textarea")
  area.id = id
  area.required = required
  area.rows = 6
  area.value = typeof value === "string" ? value : ""
  return { element: area, value: () => (area.value === "" && !required ? undefined : area.value) }
}

function switchControl(ctx: FormContext, id: string, value: unknown): Input {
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
function referenceControl(ctx: FormContext, id: string, collection: string, value: unknown, required: boolean): Input {
  const select = ctx.doc.createElement("select")
  select.id = id
  select.required = required
  select.dataset.cmsReference = collection
  select.append(el(ctx.doc, "option", { value: "" }, ["—"]))
  if (typeof value === "string" && value !== "") select.append(el(ctx.doc, "option", { value }, [value]))
  select.value = typeof value === "string" ? value : ""
  const say = (text: string) => select.after(el(ctx.doc, "p", { class: "cms-hint", role: "status" }, [text]))
  void ctx.references(collection).then(
    (entries) => {
      const known = [...select.options].find((option) => option.value !== "")
      for (const entry of entries.slice(0, REFERENCES_MAX)) {
        if (known?.value === entry.id) known.textContent = entry.title
        else select.append(el(ctx.doc, "option", { value: entry.id }, [entry.title]))
      }
      if (entries.length > REFERENCES_MAX)
        say(`Only the ${REFERENCES_MAX} entries of ${collection} changed last are offered`)
    },
    (error: unknown) =>
      say(`The entries of ${collection} could not be read: ${error instanceof Error ? error.message : String(error)}`),
  )
  return { element: select, value: () => (select.value === "" ? undefined : select.value) }
}

/** A field the form cannot render: its value as read-only JSON, kept as it is. */
export function codeControl(ctx: FormContext, id: string, value: unknown, note = CODE_NOTE): Input {
  const element = el(ctx.doc, "div", { class: "cms-code" }, [
    el(ctx.doc, "pre", { id, tabindex: "0" }, [value === undefined ? "" : JSON.stringify(value, null, 2)]),
    el(ctx.doc, "p", { class: "cms-hint" }, [note]),
  ])
  return { element, value: () => value }
}

/** A fieldset of the group's fields; keys of `value` the schema does not name are kept as they are. */
function groupControl(ctx: FormContext, field: Group, value: unknown, legend?: string): EntryForm {
  const data = isObject(value) ? { ...value } : {}
  const childOf = (key: string, schema: JsonSchema) => {
    const child = fieldControl(ctx, schema, data[key], labelOf(schema, key), field.required.includes(key))
    child.element.dataset.cmsField = key
    return child
  }
  const children = new Map(field.properties.map(([key, schema]) => [key, childOf(key, schema)]))
  const element = el(ctx.doc, "fieldset", { class: "cms-group" }, [
    ...(legend === undefined ? [] : [el(ctx.doc, "legend", {}, [legend])]),
    ...[...children.values()].map((child) => child.element),
  ])
  const read = () => {
    const result: Record<string, unknown> = Object.fromEntries(
      Object.entries(data).filter(([key]) => !children.has(key)),
    )
    for (const [key, child] of children) {
      const next = child.value()
      if (next !== undefined) result[key] = next
    }
    return result
  }
  const line = refusalLine(ctx.doc, element)
  const refuse = (issues: readonly Issue[]) => {
    for (const [key, child] of children) child.refuse(issuesAt(issues, key))
    line(issues.filter(({ path }) => !children.has(path[0] as string)))
  }
  const put = (key: string, next: unknown) => {
    if (next === undefined) delete data[key]
    else data[key] = next
    const schema = field.properties.find(([name]) => name === key)?.[1]
    if (!schema) return undefined
    const child = childOf(key, schema)
    children.get(key)!.element.replaceWith(child.element)
    children.set(key, child)
    return child.element
  }
  return { element, value: read, refuse, put }
}

/** A list of sub-forms of `item`, each moved up or down or removed, and one added at the end. */
function repeaterControl(ctx: FormContext, label: string, item: JsonSchema, value: unknown): Control {
  const { doc } = ctx
  const group = fieldOf(item) as Group
  const list = el(doc, "ol", { class: "cms-repeater" })
  let items: Control[] = []
  /** Draws the list anew, and gives the focus to the button `name` of the item `at`, or the next that works, as the pressed one is gone. */
  const render = (at?: number, name?: string) => {
    list.replaceChildren(
      ...items.map((control, index) => {
        const move = (to: number) => () => {
          ;[items[index], items[to]] = [items[to]!, items[index]!]
          render(to, to < index ? "Up" : "Down")
        }
        const actions = el(doc, "div", { class: "cms-actions" }, [
          itemButton("Up", move(index - 1), index === 0),
          itemButton("Down", move(index + 1), index === items.length - 1),
          itemButton("Remove", () => {
            items = items.filter((_, other) => other !== index)
            render(Math.min(index, items.length - 1), "Remove")
          }),
        ])
        return el(doc, "li", {}, [control.element, actions])
      }),
    )
    if (at === undefined) return
    const actions = [...(list.children[at]?.lastElementChild?.children ?? [])] as HTMLButtonElement[]
    const working = actions.filter(({ disabled }) => !disabled)
    ;(working.find(({ textContent }) => textContent === name) ?? working[0] ?? more).focus()
  }
  const itemButton = (text: string, run: () => void, disabled = false) => {
    const native = el(doc, "button", { type: "button", ...(disabled ? { disabled: "" } : {}) }, [text])
    native.addEventListener("click", () => {
      run()
      list.dispatchEvent(new doc.defaultView!.Event("input", { bubbles: true }))
    })
    return native
  }
  const add = (initial: unknown) => {
    const control = groupControl(ctx, group, initial, label)
    return isObject(initial) ? control : unchanged(control, initial)
  }
  items = (Array.isArray(value) ? value : []).map(add)
  // The answer to a save names the items by their places in what was sent, which may have moved since.
  let sent = [...items]
  render()
  const more = itemButton(`Add ${label}`, () => {
    items.push(add(emptyOf(item)))
    render()
  })
  const element = el(doc, "div", { class: "cms-field" }, [list, more])
  const line = refusalLine(doc, element)
  const refuse = (issues: readonly Issue[]) => {
    for (const one of items) one.refuse(issuesAt(issues, sent.indexOf(one)))
    line(issues.filter(({ path }) => !sent.some((_, index) => String(index) === String(path[0]))))
  }
  const read = () => {
    sent = [...items]
    return sent.map((one) => one.value())
  }
  return { element, value: read, refuse }
}

/** A Markdown document under its name: the block editor names itself, as no label reaches into it. */
export function editorField(
  ctx: FormContext,
  label: string,
  schema: JsonSchema,
  value: unknown,
  body?: EditedBody,
): DocumentControl {
  const { doc } = ctx
  const control = documentEditor(ctx, label, value, body)
  const element = el(doc, "div", { class: "cms-field" }, [
    el(doc, "span", { class: "cms-label", "aria-hidden": "true" }, [label]),
    control.element,
    ...(typeof schema.description === "string" ? [el(doc, "p", { class: "cms-hint" }, [schema.description])] : []),
  ])
  return { ...control, element }
}

/** `control` of a group the entry does not have, whose key is left out while its fields hold what they started with. */
function optional(control: Control): Control {
  const first = control.value()
  return {
    ...control,
    value: () => {
      const now = control.value()
      return same(now, first) ? undefined : now
    },
  }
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
  const type = customType(schema)
  if (type !== undefined && ctx.extensions?.fields.has(type)) {
    const json = (kept: unknown) => codeControl(ctx, nextId(), kept, "The value is kept as it is").element
    return labelled(ctx, id, label, schema, ctx.extensions.field(type, { id, label, schema, value, required, json }))
  }
  switch (field.kind) {
    case "group": {
      const control = groupControl(ctx, field, value, label)
      if (value === undefined) return required ? control : optional(control)
      return isObject(value) ? control : unchanged(control, value)
    }
    case "repeater":
      return Array.isArray(value)
        ? repeaterControl(ctx, label, field.item, value)
        : unchanged(repeaterControl(ctx, label, field.item, value), value)
    case "markdown":
      return editorField(ctx, label, schema, value)
    case "text":
    case "number":
    case "date":
    case "media": {
      if (field.kind === "date" && field.time) return momentControl(ctx, id, label, schema, value, required)
      const input =
        field.kind === "media" && ctx.media
          ? mediaPicker(ctx.doc, ctx.media, { id, value, required })
          : inputControl(ctx, id, field, schema, value, required)
      return labelled(ctx, id, label, schema, unchanged(input, value))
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
                : codeControl(ctx, id, value, type === undefined ? CODE_NOTE : typeNote(type))
      return labelled(ctx, id, label, schema, unchanged(control, value))
    }
  }
}

/** The form of an entry's `data` from its collection's JSON Schema; a schema that is no object of fields shows the data as JSON. */
export function entryForm(ctx: FormContext, schema: JsonSchema, data: Record<string, unknown>): EntryForm {
  const field = fieldOf(schema)
  if (field.kind === "group") return groupControl(ctx, field, data)
  const id = nextId()
  let now = data
  const control = labelled(ctx, id, "Data", schema, codeControl(ctx, id, data))
  return {
    ...control,
    value: () => now,
    put: (name, value) => {
      const { [name]: _, ...rest } = now
      now = value === undefined ? rest : { ...rest, [name]: value }
      control.element.querySelector(`#${id}`)!.textContent = JSON.stringify(now, null, 2)
      return undefined
    },
  }
}
