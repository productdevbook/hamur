export type FixedValue = string | string[] | null

/** The param sets of a `dynamicParams = false` page; each set lists the values of `names` in order, `null` for an optional param left out. */
export interface FixedParams {
  names: string[]
  sets: FixedValue[][]
}

export type FixedParamsTable = Record<string, FixedParams>

const settled = (value: string | string[] | null | undefined): FixedValue =>
  value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0) ? null : value
const keyOf = (values: Array<string | string[] | null | undefined>) => JSON.stringify(values.map(settled))
const keys = new WeakMap<FixedParams, Set<string>>()

/** True when `params` (the route table's, decoded) is one of the listed sets. */
export function isListed(fixed: FixedParams, params: Record<string, string | string[] | undefined>): boolean {
  let known = keys.get(fixed)
  if (!known) keys.set(fixed, (known = new Set(fixed.sets.map(keyOf))))
  return known.has(keyOf(fixed.names.map((name) => params[name])))
}

/** `#hamur/fixed-params` holds the placeholder until the build has run the entries; the text is then the table as JSON. */
export function fixedParamsFrom(text: string): FixedParamsTable {
  return text.startsWith("{") ? (JSON.parse(text) as FixedParamsTable) : {}
}
