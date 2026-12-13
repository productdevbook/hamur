import { isSide, MAX_SIDE } from "../options.ts"
import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E6112 } from "hamur/diagnostics/og-image/HAMUR_E6112"
import { HAMUR_E6113 } from "hamur/diagnostics/og-image/HAMUR_E6113"
import { HAMUR_E6114 } from "hamur/diagnostics/og-image/HAMUR_E6114"
import { HAMUR_E6115 } from "hamur/diagnostics/og-image/HAMUR_E6115"
import { HAMUR_E6116 } from "hamur/diagnostics/og-image/HAMUR_E6116"

export interface CallDefaults {
  template: string
  width: number
  height: number
  /** The template names of `app/og/` and the package's `Default`, sorted. */
  names: readonly string[]
}

export interface ResolvedCall {
  template: string
  props: Record<string, unknown>
  alt?: string
  width: number
  height: number
}

const show = (value: unknown): string => JSON.stringify(value) ?? String(value)

function kindOf(value: unknown): string | undefined {
  if (value === null || typeof value === "string" || typeof value === "boolean") return undefined
  if (typeof value === "number") return Number.isFinite(value) ? undefined : `the number ${String(value)}`
  if (typeof value === "function") return "a function"
  if (typeof value === "undefined") return "undefined"
  if (typeof value !== "object") return `a ${typeof value}`
  const prototype = Object.getPrototypeOf(value)
  if (Array.isArray(value) || prototype === Object.prototype || prototype === null) return undefined
  return `a ${(prototype as { constructor?: { name?: string } }).constructor?.name || "class instance"}`
}

/** The path of the first value JSON cannot carry and what it is; an `undefined` property is dropped as JSON drops it. */
function firstNonJson(value: unknown, path: string, seen: Set<object>): [string, string] | undefined {
  const kind = kindOf(value)
  if (kind !== undefined) return [kind, path]
  if (typeof value !== "object" || value === null) return undefined
  if (seen.has(value)) return ["a circular reference", path]
  seen.add(value)
  if (Array.isArray(value)) {
    for (const [index, item] of value.entries()) {
      const found = firstNonJson(item, `${path}[${index}]`, seen)
      if (found) return found
    }
  } else {
    for (const [key, item] of Object.entries(value)) {
      if (item === undefined) continue
      const found = firstNonJson(
        item,
        /^[A-Za-z_$][\w$]*$/.test(key) ? `${path}.${key}` : `${path}[${show(key)}]`,
        seen,
      )
      if (found) return found
    }
  }
  seen.delete(value)
  return undefined
}

/** The call's input with the module's defaults, or the error thrown at the call. */
export function resolveCall(input: Record<string, unknown>, defaults: CallDefaults): ResolvedCall {
  const template = input.template ?? defaults.template
  if (typeof template !== "string" || !defaults.names.includes(template))
    throw new DiagnosticError(HAMUR_E6112, { template: show(template), names: defaults.names.join(", ") })
  const props = input.props ?? {}
  if (typeof props !== "object" || props === null || Array.isArray(props))
    throw new DiagnosticError(HAMUR_E6113, { template: show(template), shown: show(props) })
  const found = firstNonJson(props, "props", new Set())
  if (found) throw new DiagnosticError(HAMUR_E6114, { template: show(template), kind: found[0], path: found[1] })
  const sides = { width: input.width ?? defaults.width, height: input.height ?? defaults.height }
  for (const [key, value] of Object.entries(sides)) {
    if (!isSide(value)) throw new DiagnosticError(HAMUR_E6115, { key, max: MAX_SIDE, shown: show(value) })
  }
  if (input.alt !== undefined && typeof input.alt !== "string")
    throw new DiagnosticError(HAMUR_E6116, { shown: show(input.alt) })
  return {
    template,
    props: JSON.parse(JSON.stringify(props)) as Record<string, unknown>,
    ...(input.alt === undefined ? {} : { alt: input.alt }),
    width: sides.width as number,
    height: sides.height as number,
  }
}
