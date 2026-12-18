const PLAIN = /^\p{L}[\p{L}\p{N} _./-]*$/u
const RESERVED = /^(?:true|false|null|yes|no|on|off|y|n)$/i

const isMapping = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value) && !(value instanceof Date)

function scalar(value: unknown): string {
  if (value === null || value === undefined) return "null"
  if (typeof value === "string")
    return PLAIN.test(value) && !value.endsWith(" ") && !RESERVED.test(value) ? value : JSON.stringify(value)
  if (typeof value === "number") {
    if (Number.isNaN(value)) return ".nan"
    return Number.isFinite(value) ? String(value) : value > 0 ? ".inf" : "-.inf"
  }
  if (typeof value === "boolean" || typeof value === "bigint") return String(value)
  if (value instanceof Date) return JSON.stringify(value.toISOString())
  return JSON.stringify(String(value))
}

const entries = (mapping: Record<string, unknown>): Array<[string, unknown]> =>
  Object.entries(mapping).filter(([, value]) => value !== undefined)

function flow(value: unknown): string {
  if (Array.isArray(value) && value.length === 0) return "[]"
  if (isMapping(value) && entries(value).length === 0) return "{}"
  return scalar(value)
}

const nested = (value: unknown): boolean =>
  (Array.isArray(value) && value.length > 0) || (isMapping(value) && entries(value).length > 0)

function lines(value: unknown, indent: number): string[] {
  return Array.isArray(value) ? sequence(value, indent) : mapping(value as Record<string, unknown>, indent)
}

function mapping(value: Record<string, unknown>, indent: number): string[] {
  const pad = " ".repeat(indent)
  return entries(value).flatMap(([key, item]) =>
    nested(item) ? [`${pad}${scalar(key)}:`, ...lines(item, indent + 2)] : [`${pad}${scalar(key)}: ${flow(item)}`],
  )
}

function sequence(value: unknown[], indent: number): string[] {
  const pad = " ".repeat(indent)
  return value.flatMap((item) => {
    if (!nested(item)) return [`${pad}- ${flow(item)}`]
    const [first, ...rest] = lines(item, indent + 2)
    return [`${pad}- ${first!.slice(indent + 2)}`, ...rest]
  })
}

/** The YAML block of a frontmatter mapping: block style, plain scalars where nothing can be misread, JSON strings elsewhere. */
export function stringifyYaml(value: Record<string, unknown>): string {
  const text = mapping(value, 0).join("\n")
  return text === "" ? "" : `${text}\n`
}
