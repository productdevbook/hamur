/** The Markdown name of the block that shows a form, the component `CmsForm`. */
export const FORM_BLOCK = "cms-form"
/** A field no visitor sees: a post that fills it comes from a script. */
export const HONEYPOT = "_website"

type Json = Readonly<Record<string, unknown>>

/** A longer text is a text area. */
const LINE_MAX = 200

/** A field of a form, as `CmsForm` draws it. */
export interface FormField {
  name: string
  label: string
  control: "text" | "textarea" | "number" | "date" | "checkbox" | "select" | "checkboxes"
  hint?: string
  required?: boolean
  /** The choices of `select` and `checkboxes`. */
  options?: string[]
  min?: number
  max?: number
  step?: number | "any"
  minLength?: number
  maxLength?: number
}

/** The props of `CmsForm`: the CMS gives `action` and `fields` as the page is read, and an entry names the `form` alone. */
export interface CmsFormProps {
  /** The name of the form's collection. */
  form: string
  /** Where the form posts to; nothing is drawn without it, as for a form the site no longer has. */
  action?: string
  fields?: readonly FormField[]
}

/** An element of a form: its tag, its attributes by their HTML names and its children. */
export type FormElement = [tag: string, attributes: Record<string, string | true>, ...children: FormNode[]]
export type FormNode = string | FormElement

const isRecord = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value)

/** Whether the schema of a collection says that it is a form. */
export const isForm = (schema: unknown): boolean => isRecord(schema) && schema["x-hamur-cms"] === "form"

const isOptions = (value: unknown): value is string[] =>
  Array.isArray(value) &&
  value.every((one) => typeof one === "string" && one.trim() !== "" && !/[\x00-\x1f\x7f]/.test(one))

function controlOf(schema: Json): FormField["control"] | undefined {
  const { type, format, items, maxLength } = schema
  const cms = schema["x-hamur-cms"]
  if (schema.enum !== undefined) return isOptions(schema.enum) && cms === undefined ? "select" : undefined
  if (type === "array") return cms === undefined && isRecord(items) && isOptions(items.enum) ? "checkboxes" : undefined
  if (type === "string") {
    if (format !== undefined) return format === "date" && cms === undefined ? "date" : undefined
    if (cms === "textarea") return "textarea"
    if (cms !== undefined) return undefined
    return typeof maxLength === "number" && maxLength > LINE_MAX ? "textarea" : "text"
  }
  if (cms !== undefined) return undefined
  if (type === "number" || type === "integer") return "number"
  return type === "boolean" ? "checkbox" : undefined
}

const propertiesOf = (schema: Json): Array<[string, Json]> =>
  Object.entries(isRecord(schema.properties) ? schema.properties : {}).filter((entry): entry is [string, Json] =>
    isRecord(entry[1]),
  )

/** The first problem of a schema `schemaProblem` takes as that of a form. */
export function formProblem(schema: Json): string | undefined {
  const fields = propertiesOf(schema)
  if (!fields.length) return "a form needs a field"
  for (const [name, field] of fields) {
    if (name === HONEYPOT || name.includes('"'))
      return `a form cannot have a field ${JSON.stringify(name)}; choose another name`
    if (controlOf(field) === undefined)
      return `schema.properties.${name} is no field of a form; a form takes text, long text, numbers, yes or no, dates without a time, and one or more of a list of texts`
  }
  return undefined
}

const numberOf = (value: unknown): number | undefined => (typeof value === "number" ? value : undefined)

const isMultiple = (value: number, of: number): boolean => Math.abs(value / of - Math.round(value / of)) < 1e-9

/** A browser counts the steps of an input from its `min`, a schema from 0: the first multiple is the `min`, or any number passes the input. */
function stepsOf({ type, minimum, multipleOf }: Json): Pick<FormField, "step" | "min"> {
  const min = numberOf(minimum)
  const step = numberOf(multipleOf) ?? (type === "integer" ? 1 : undefined)
  if (step === undefined) return { step: "any", ...(min === undefined ? {} : { min }) }
  if (min === undefined || isMultiple(min, step)) return { step, ...(min === undefined ? {} : { min }) }
  return Number.isInteger(step) ? { step, min: Math.ceil(min / step) * step } : { step: "any", min }
}

/** The fields of a form in the order of its schema. */
export function formFields(schema: Json): FormField[] {
  const required = Array.isArray(schema.required) ? schema.required : []
  return propertiesOf(schema).flatMap(([name, field]): FormField[] => {
    const control = controlOf(field)
    if (control === undefined) return []
    const options =
      control === "select" ? field.enum : control === "checkboxes" ? (field.items as Json).enum : undefined
    return [
      {
        name,
        label: typeof field.title === "string" && field.title.trim() !== "" ? field.title : name,
        control,
        ...(typeof field.description === "string" && field.description !== "" ? { hint: field.description } : {}),
        ...(required.includes(name) ? { required: true } : {}),
        ...(options === undefined ? {} : { options: options as string[] }),
        ...defined({
          ...(control === "number" ? stepsOf(field) : {}),
          max: numberOf(field.maximum),
          minLength: numberOf(field.minLength),
          maxLength: numberOf(field.maxLength),
        }),
      },
    ]
  })
}

const defined = <T extends object>(values: T) =>
  Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined)) as {
    [K in keyof T]?: Exclude<T[K], undefined>
  }

/** What a post that was refused sent, which its answer shows again. */
export interface FormState {
  values?: Readonly<Record<string, readonly string[]>>
  /** Why a field was refused, by its name. */
  issues?: Readonly<Record<string, string>>
}

const own = <T>(record: Readonly<Record<string, T>> | undefined, name: string): T | undefined =>
  record && Object.hasOwn(record, name) ? record[name] : undefined

function controlNode(field: FormField, values: readonly string[]): FormElement {
  const { name, control, options = [] } = field
  const value = values[0]
  const attributes: Record<string, string | true> = { name, ...(field.required ? { required: true } : {}) }
  for (const key of ["min", "max", "step", "minLength", "maxLength"] as const)
    if (field[key] !== undefined) attributes[key.toLowerCase()] = String(field[key])
  // Without a `min` a browser counts the steps from the value, so a refused one would keep the right ones out.
  if (typeof field.step === "number" && field.min === undefined && value && !isMultiple(Number(value), field.step))
    attributes.step = "any"
  if (control === "textarea") {
    const rows = { ...attributes, rows: "6" }
    return value === undefined ? ["textarea", rows] : ["textarea", rows, value]
  }
  if (control === "select")
    return [
      "select",
      attributes,
      ["option", { value: "" }, "-"],
      ...options.map((one): FormElement => [
        "option",
        { value: one, ...(values.includes(one) ? { selected: true } : {}) },
        one,
      ]),
    ]
  if (control === "checkbox")
    return ["input", { ...attributes, type: "checkbox", value: "true", ...(value === "true" ? { checked: true } : {}) }]
  return ["input", { ...attributes, type: control, ...(value === undefined ? {} : { value }) }]
}

function fieldNode(field: FormField, { values, issues }: FormState): FormElement {
  const { name, label, control, hint, options = [] } = field
  const sent = own(values, name) ?? []
  const issue = own(issues, name)
  const notes: FormNode[] = [
    ...(hint === undefined ? [] : [" ", ["small", {}, hint] as FormElement]),
    ...(issue === undefined ? [] : [" ", ["strong", { role: "alert" }, issue] as FormElement]),
  ]
  if (control === "checkboxes")
    return [
      "fieldset",
      {},
      ["legend", {}, label],
      ...options.map((one): FormElement => [
        "label",
        {},
        ["input", { type: "checkbox", name, value: one, ...(sent.includes(one) ? { checked: true } : {}) }],
        ` ${one} `,
      ]),
      ...notes,
    ]
  const input = controlNode(field, sent)
  return ["p", {}, ["label", {}, ...(control === "checkbox" ? [input, ` ${label}`] : [`${label} `, input])], ...notes]
}

/** The `<form>` of `CmsForm`, which posts without a script; `undefined` for a form the page was given no fields of. */
export function formNode({ action, fields }: CmsFormProps, state: FormState = {}): FormElement | undefined {
  if (action === undefined || !fields?.length) return undefined
  return [
    "form",
    { class: "cms-form", method: "post", action, enctype: "multipart/form-data" },
    ...fields.map((field) => fieldNode(field, state)),
    [
      "p",
      { hidden: true },
      [
        "label",
        {},
        "Leave this empty ",
        ["input", { type: "text", name: HONEYPOT, tabindex: "-1", autocomplete: "off" }],
      ],
    ],
    ["p", {}, ["button", { type: "submit" }, "Send"]],
  ]
}

const ESCAPES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
}
const escaped = (text: string) => text.replace(/[&<>"']/g, (char) => ESCAPES[char]!)

/** `node` as HTML, every text and value escaped. */
export function formHtml(node: FormNode): string {
  if (typeof node === "string") return escaped(node)
  const [tag, attributes, ...children] = node
  let open = `<${tag}`
  for (const [name, value] of Object.entries(attributes))
    open += value === true ? ` ${name}` : ` ${name}="${escaped(value)}"`
  if (tag === "input" || tag === "br") return `${open}>`
  // HTML drops a line break right after <textarea>.
  return `${open}>${tag === "textarea" ? "\n" : ""}${children.map(formHtml).join("")}</${tag}>`
}
