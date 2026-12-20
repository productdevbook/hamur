import { FORM_BLOCK, formFields, isForm } from "../form.ts"
import { formAction } from "./form-page.ts"
import type { SiteCollection } from "./collections.ts"

type Json = Record<string, unknown>

/** A value nested deeper than this is left as it is stored. */
const DEPTH_MAX = 500

const isRecord = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value)

/** `value` with `change` applied to the props of each block `CmsForm` in it; the same value when it has none. */
function eachForm(value: unknown, change: (props: Json) => Json, depth = 0): unknown {
  if (typeof value !== "object" || value === null || depth > DEPTH_MAX) return value
  if (Array.isArray(value) && value[0] === FORM_BLOCK && isRecord(value[1]))
    return [FORM_BLOCK, change(value[1]), ...value.slice(2)]
  const entries = Object.entries(value)
  let changed = false
  const next = entries.map(([key, item]): [string, unknown] => {
    const own = eachForm(item, change, depth + 1)
    changed ||= own !== item
    return [key, own]
  })
  if (!changed) return value
  return Array.isArray(value) ? next.map(([, item]) => item) : Object.fromEntries(next)
}

/**
 * `entries` as a visitor reads them: each block `CmsForm` has the address it posts to and the fields the form has now, and one that names no
 * form of the site its name alone, with which it draws nothing. `read` gives the collections of the site, and is called only for an entry with
 * such a block; an entry without one is the same object.
 */
export async function withForms<T extends object>(
  entries: readonly T[],
  { baseURL, read }: { baseURL: string; read(): Promise<readonly SiteCollection[]> },
  plain: WeakSet<object> = new WeakSet(),
): Promise<T[]> {
  for (const entry of entries) {
    if (plain.has(entry)) continue
    let found = false
    eachForm(entry, (props) => {
      found = true
      return props
    })
    if (!found) plain.add(entry)
  }
  if (entries.every((entry) => plain.has(entry))) return [...entries]
  const forms = new Map((await read()).filter(({ schema }) => isForm(schema)).map((form) => [form.name, form]))
  const fill = ({ action: _action, fields: _fields, ...props }: Json): Json => {
    const { form } = props
    const own = typeof form === "string" ? forms.get(form) : undefined
    return own ? { ...props, action: formAction(baseURL, own.name), fields: formFields(own.schema) } : props
  }
  return entries.map((entry) => (plain.has(entry) ? entry : (eachForm(entry, fill) as T)))
}
