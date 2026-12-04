import { NAME_PATTERN } from "./name.ts"
import type { IconifyJSON } from "./types.ts"

const MAX_BODY_LENGTH = 64 * 1024
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
const ICON_NUMBERS = ["width", "height", "left", "top", "rotate"] as const

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value)

/** Copies the known keys of an icon or alias; undefined when one is of the wrong type. */
function cleanEntry(value: unknown, alias: boolean): Record<string, unknown> | undefined {
  if (!isObject(value)) return undefined
  const out: Record<string, unknown> = {}
  if (alias) {
    if (typeof value.parent !== "string") return undefined
    out.parent = value.parent
  } else {
    if (typeof value.body !== "string" || value.body.length > MAX_BODY_LENGTH) return undefined
    out.body = value.body
  }
  for (const key of ICON_NUMBERS) {
    if (value[key] === undefined) continue
    if (!finite(value[key])) return undefined
    out[key] = value[key]
  }
  for (const key of ["hFlip", "vFlip"]) {
    if (value[key] === undefined) continue
    if (typeof value[key] !== "boolean") return undefined
    out[key] = value[key]
  }
  return out
}

/** The upstream answer reduced to what `resolveIcon` reads: known keys, right types, aliases with a known parent. */
export function cleanCollection(prefix: string, body: Record<string, unknown>): IconifyJSON {
  const clean: Record<string, unknown> = { prefix, icons: {} }
  for (const key of ["width", "height", "left", "top"]) if (finite(body[key])) clean[key] = body[key]
  const icons = clean.icons as Record<string, unknown>
  for (const [name, value] of Object.entries(body.icons as Record<string, unknown>)) {
    const entry = NAME_PATTERN.test(name) ? cleanEntry(value, false) : undefined
    if (entry) icons[name] = entry
  }
  if (isObject(body.aliases)) {
    const aliases: Record<string, unknown> = {}
    const candidates = Object.entries(body.aliases)
      .filter(([name]) => NAME_PATTERN.test(name))
      .flatMap(([name, value]) => {
        const entry = cleanEntry(value, true)
        return entry ? [[name, entry] as const] : []
      })
    for (let changed = true; changed;) {
      changed = false
      for (const [name, entry] of candidates) {
        if (Object.hasOwn(aliases, name)) continue
        const parent = entry.parent as string
        if (Object.hasOwn(icons, parent) || Object.hasOwn(aliases, parent)) {
          aliases[name] = entry
          changed = true
        }
      }
    }
    clean.aliases = aliases
  }
  return clean as unknown as IconifyJSON
}
