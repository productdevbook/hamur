import { formFields, HONEYPOT } from "../form.ts"
import { jsonSchema, type JsonSchema } from "./json-schema.ts"

export interface FormIssue {
  message: string
  path: string[]
}

/** What a post sent: the `data` to store, or why it is refused; `values` are its texts, which a page without a script shows again. */
export interface FormInput {
  data: Record<string, unknown>
  issues: FormIssue[]
  values: Record<string, string[]>
}

/** The first message of each field, as `FormState` shows it. */
export const textsOf = (issues: readonly FormIssue[]): Record<string, string> =>
  Object.fromEntries(issues.toReversed().map(({ path, message }) => [path[0] ?? "", message]))

/** The issues one answer lists. */
const ISSUES_MAX = 100

const NUMBER = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i

const isBlank = (value: unknown) =>
  value === undefined ||
  value === null ||
  (typeof value === "string" && value.trim() === "") ||
  (Array.isArray(value) && value.every((one) => one === ""))

const isStorable = (value: unknown): boolean =>
  typeof value !== "string" || (value.isWellFormed() && !value.includes("\0"))

/** The fields a post sends, by name: the texts of a form, more than one under a name as a list, or the JSON as it is. */
function fieldsOf(body: FormData | Record<string, unknown>): Map<string, unknown> {
  if (!(body instanceof FormData)) return new Map(Object.entries(body))
  const fields = new Map<string, unknown>()
  body.forEach((value, name) => {
    if (typeof value !== "string" && value.size === 0 && value.name === "") return
    const before = fields.get(name)
    if (Array.isArray(before)) before.push(value)
    else fields.set(name, before === undefined ? value : [before, value])
  })
  return fields
}

/** Whether the field no visitor sees was filled. */
export function isTrapped(body: FormData | Record<string, unknown>): boolean {
  const value = body instanceof FormData ? body.getAll(HONEYPOT).join("") : body[HONEYPOT]
  return value !== undefined && value !== null && value !== ""
}

/**
 * The message a post to the form of `schema` sends, with every issue. A blank field is one that was not sent; a form sends texts, so the text
 * of a number, a yes or no and a choice is read as the field holds it. A field the form does not have is refused unless it is blank, as one a
 * page opened before a change still sends.
 */
export async function readFormInput(schema: JsonSchema, body: FormData | Record<string, unknown>): Promise<FormInput> {
  const isPost = body instanceof FormData
  const sent = fieldsOf(body)
  sent.delete(HONEYPOT)
  const data: Array<[string, unknown]> = []
  const issues: FormIssue[] = []
  const values: Array<[string, string[]]> = []
  for (const { name, control, required } of formFields(schema)) {
    const given = sent.get(name)
    sent.delete(name)
    const list = Array.isArray(given) ? given : [given]
    const texts = list.filter((one) => typeof one === "string")
    if (isPost && texts.length) values.push([name, texts])
    const fail = (message: string) => void issues.push({ message, path: [name] })
    if (isBlank(given)) {
      if (control === "checkbox" && isPost && !required) data.push([name, false])
      continue
    }
    if (list.some((one) => one instanceof Blob)) fail("A form takes no files")
    else if (!list.every(isStorable)) fail("Holds a character that cannot be stored")
    else if (control === "checkboxes")
      data.push([name, isPost ? [...new Set(texts.filter((text) => text !== ""))] : given])
    else if (Array.isArray(given)) fail("Takes one value")
    else if (control === "checkbox") {
      const value = isPost && (given === "true" || given === "on") ? true : isPost && given === "false" ? false : given
      if (required && value === false) fail("Required")
      else data.push([name, value])
    } else if (control === "number" && isPost) {
      const text = String(given).trim()
      data.push([name, NUMBER.test(text) ? Number(text) : text])
    } else data.push([name, typeof given === "string" ? given.replace(/\r\n?/g, "\n") : given])
  }
  for (const [name, value] of sent) if (!isBlank(value)) issues.push({ message: "Unknown field", path: [name] })
  const message = Object.fromEntries(data)
  const checked = await jsonSchema({ ...schema, additionalProperties: false })["~standard"].validate(message)
  const named = new Set(issues.map(({ path }) => path[0]))
  for (const issue of checked.issues ?? []) {
    const path = (issue.path ?? []).map((segment) => String(typeof segment === "object" ? segment.key : segment))
    if (!named.has(path[0])) issues.push({ message: issue.message, path })
  }
  return { data: message, issues: issues.slice(0, ISSUES_MAX), values: Object.fromEntries(values) }
}
