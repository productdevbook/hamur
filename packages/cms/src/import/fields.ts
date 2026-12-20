import type { MdNode, MdProps } from "hamur/markdown"

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** The schema of the field `key` of a collection, `undefined` for one it does not declare. */
export function fieldOf(schema: unknown, key: string): unknown {
  const properties = isRecord(schema) && isRecord(schema.properties) ? schema.properties : {}
  return Object.hasOwn(properties, key) ? properties[key] : undefined
}

/** Whether an entry of the collection may have the field `key`. */
export const takesField = (schema: unknown, key: string): boolean =>
  !(isRecord(schema) && schema.additionalProperties === false) || fieldOf(schema, key) !== undefined

export const isMediaField = (form: unknown): boolean => isRecord(form) && form["x-hamur-cms"] === "media"

/** `value` with the text of each media field of `form` as `bring` answers it; one it answers with `undefined` is left out. */
export async function withMedia(
  form: unknown,
  value: unknown,
  bring: (address: string) => Promise<string | undefined>,
): Promise<unknown> {
  if (isMediaField(form)) return typeof value === "string" && value !== "" ? bring(value) : value
  if (!isRecord(form)) return value
  if (Array.isArray(value)) {
    if (!isRecord(form.items)) return value
    const items: unknown[] = []
    for (const item of value) {
      const changed = await withMedia(form.items, item, bring)
      if (changed !== undefined) items.push(changed)
    }
    return items
  }
  if (!isRecord(value)) return value
  const entries: Array<[string, unknown]> = []
  for (const [key, item] of Object.entries(value)) {
    const changed = await withMedia(fieldOf(form, key), item, bring)
    if (changed !== undefined) entries.push([key, changed])
  }
  return Object.fromEntries(entries)
}

/** `nodes` with the props `change` answers for each element, in the order of the text; an element it answers with `undefined` goes. */
export async function withProps(
  nodes: readonly MdNode[],
  change: (tag: string, props: MdProps, children: readonly MdNode[]) => Promise<MdProps | undefined>,
): Promise<MdNode[]> {
  const out: MdNode[] = []
  for (const node of nodes) {
    if (typeof node === "string") {
      out.push(node)
      continue
    }
    const [tag, props, ...children] = node
    const changed = await change(tag, props, children as MdNode[])
    if (changed) out.push([tag, changed, ...(await withProps(children as MdNode[], change))])
  }
  return out
}
