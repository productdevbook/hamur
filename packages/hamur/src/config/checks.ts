export function show(value: unknown): string {
  if (value === undefined) return "undefined"
  if (typeof value === "number") return String(value)
  if (value === null || typeof value === "string" || typeof value === "boolean") return JSON.stringify(value)
  if (typeof value === "function") return "a function"
  return Array.isArray(value) ? "an array" : typeof value === "object" ? "an object" : String(value)
}

export function list(values: readonly (string | number)[]): string {
  const quoted = values.map((value) => JSON.stringify(value))
  return quoted.length > 1 ? `${quoted.slice(0, -1).join(", ")} or ${quoted.at(-1)}` : quoted.join("")
}

export const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)
export const isInteger = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value)

export function checkBoolean(path: string, value: unknown, problems: string[]): void {
  if (value !== undefined && typeof value !== "boolean") problems.push(`${path} must be a boolean (got ${show(value)})`)
}
