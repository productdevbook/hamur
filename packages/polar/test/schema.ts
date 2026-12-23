import SCHEMAS from "./polar-2027-01.json" with { type: "json" }

/**
 * The schemas of Polar's OpenAPI file of version 2027-01 that the fake answers with: each field with its type, and `?` after
 * a name that may be missing. Of a union, only the members the fake uses are kept.
 */
export type SchemaName = keyof typeof SCHEMAS

const UUID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/
const TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const BASE: Record<string, (value: unknown) => boolean> = {
  any: () => true,
  never: () => false,
  null: (value) => value === null,
  string: (value) => typeof value === "string",
  uuid: (value) => typeof value === "string" && UUID.test(value),
  time: (value) => typeof value === "string" && TIME.test(value),
  integer: Number.isInteger,
  number: Number.isFinite,
  boolean: (value) => typeof value === "boolean",
  object: isRecord,
}

function unionOf(type: string): string[] {
  const members = [""]
  let depth = 0
  for (const char of type) {
    if (char === "(") depth++
    if (char === ")") depth--
    if (char === "|" && depth === 0) members.push("")
    else members[members.length - 1] += char
  }
  return members
}

function check(type: string, value: unknown, at: string): string[] {
  const members = unionOf(type)
  if (members.length > 1) {
    const found = members.map((member) => check(member, value, at))
    if (found.some((problems) => problems.length === 0)) return []
    return found.toSorted((a, b) => b.length - a.length)[0]!
  }
  const base = BASE[type]
  if (base) return base(value) ? [] : [`${at} is no ${type}: ${JSON.stringify(value)}`]
  if (type.startsWith('"'))
    return JSON.stringify(value) === type ? [] : [`${at} is not ${type}: ${JSON.stringify(value)}`]
  if (type.endsWith("[]")) {
    if (!Array.isArray(value)) return [`${at} is no list`]
    const item = type.slice(0, -2).replace(/^\((.*)\)$/, "$1")
    return value.flatMap((entry, index) => check(item, entry, `${at}[${index}]`))
  }
  const schema = SCHEMAS[type as SchemaName] as string | Record<string, string>
  if (typeof schema === "string") return check(schema, value, at)
  if (!isRecord(value)) return [`${at} is no ${type}: ${JSON.stringify(value)}`]
  const names = Object.keys(schema).map((name) => name.replace("?", ""))
  const unknown = Object.keys(value).filter((name) => !names.includes(name))
  return [
    ...unknown.map((name) => `${at}.${name} is no field of ${type}`),
    ...Object.entries(schema).flatMap(([field, wanted]) => {
      const name = field.replace("?", "")
      if (!Object.hasOwn(value, name)) return name === field ? [`${at}.${name} is missing`] : []
      return check(wanted, value[name], `${at}.${name}`)
    }),
  ]
}

/** What in `value` is not as Polar's schema `name` says; empty when all is. */
export const problemsOf = (name: SchemaName, value: unknown): string[] => check(name, value, name)
