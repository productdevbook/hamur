import { fieldName, pathOf } from "./form.ts"

/** A string, a finite number or a bigint is shown as a control's value; anything else is not. */
export function textOf(value: unknown): string | undefined {
  if (typeof value === "string") return value
  if (typeof value === "number" && !Number.isNaN(value)) return String(value)
  if (typeof value === "bigint") return String(value)
  return undefined
}

/** Whether a field's value (a scalar or an array of them) is `value` or holds it. */
export function holds(current: unknown, value: string): boolean {
  if (Array.isArray(current)) return current.some((item) => textOf(item) === value)
  return textOf(current) === value
}

/** The entry of `values` a control named `name` (prefix and path as `formToObject` reads them) posts. */
export function valueOfControl(values: unknown, name: string): unknown {
  let current = values
  try {
    for (const key of pathOf(fieldName(name).name)) {
      if (typeof current !== "object" || current === null || !Object.hasOwn(current, String(key))) return undefined
      current = (current as Record<string, unknown>)[String(key)]
    }
  } catch {
    return undefined
  }
  return current
}
