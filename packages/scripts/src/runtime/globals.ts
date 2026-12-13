import type { ScriptInput } from "../types.ts"
import { shown } from "./input-schema.ts"
import { DiagnosticError } from "hamur/adapter"

/** `src` is an absolute http(s) URL or a path starting with "/". */
export const isScriptSrc = (src: string): boolean => /^https?:\/\/./i.test(src) || src.startsWith("/")

/**
 * What `runtimeConfig.public.scripts.globals.<name>` holds at server start: `false` drops the global, a string is
 * its `src`, an object its input with a string `src`. Anything else throws.
 */
export function globalInput(name: string, value: unknown): ScriptInput | undefined {
  if (value === false || value === undefined) return undefined
  const input = typeof value === "string" ? { src: value } : value
  if (typeof input !== "object" || input === null || Array.isArray(input))
    throw new DiagnosticError("HAMUR_E6316", `scripts: globals.${name} must be { src } or false (got ${shown(value)})`)
  const src = (input as { src?: unknown }).src
  if (typeof src !== "string" || src === "")
    throw new DiagnosticError(
      "HAMUR_E6317",
      `scripts: globals.${name}.src must be a non-empty string (got ${shown(src)})`,
    )
  if (!isScriptSrc(src))
    throw new DiagnosticError(
      "HAMUR_E6317",
      `scripts: globals.${name}.src ${JSON.stringify(src)} must be an absolute http or https URL, or start with "/"`,
    )
  return input as ScriptInput
}

/** Every global of `runtimeConfig.public.scripts` checked once, at server start. */
export function checkGlobals(scripts: unknown): void {
  const globals = (scripts as { globals?: unknown } | undefined)?.globals
  if (globals === false || globals === undefined) return
  if (typeof globals !== "object" || globals === null || Array.isArray(globals))
    throw new DiagnosticError("HAMUR_E6316", `scripts: globals must be an object or false (got ${shown(globals)})`)
  for (const [name, value] of Object.entries(globals)) globalInput(name, value)
}
