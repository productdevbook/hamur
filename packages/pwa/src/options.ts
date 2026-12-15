import type { PwaIcons, PwaOptions } from "./types.ts"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E6201 } from "./diagnostics/HAMUR_E6201.ts"
import { HAMUR_E6211 } from "./diagnostics/HAMUR_E6211.ts"

export const DEFAULT_SIZES = [192, 512]
const ICON_KEYS = ["source", "maskable", "sizes", "apple"]

export interface ResolvedPwaOptions {
  registerType: "prompt" | "autoUpdate"
  icons: false | { source: string; maskable?: string; sizes: number[]; apple: boolean }
}

const shown = (value: unknown): string =>
  typeof value === "function" ? "a function" : (JSON.stringify(value) ?? String(value))
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

function resolveIcons(value: unknown): ResolvedPwaOptions["icons"] {
  if (value === undefined || value === false) return false
  if (!isObject(value))
    throw new DiagnosticError(HAMUR_E6201, {
      subject: "pwa.icons",
      expected: "an object or false",
      shown: shown(value),
    })
  for (const key of Object.keys(value))
    if (!ICON_KEYS.includes(key))
      throw new DiagnosticError(HAMUR_E6211, { subject: `pwa.icons.${key}`, allowed: ICON_KEYS.join(", ") })
  const { source, maskable, sizes, apple } = value as Partial<Record<keyof PwaIcons, unknown>>
  if (typeof source !== "string" || source === "")
    throw new DiagnosticError(HAMUR_E6201, {
      subject: "pwa.icons.source",
      expected: "a file path",
      shown: shown(source),
    })
  if (maskable !== undefined && (typeof maskable !== "string" || maskable === ""))
    throw new DiagnosticError(HAMUR_E6201, {
      subject: "pwa.icons.maskable",
      expected: "a file path",
      shown: shown(maskable),
    })
  if (apple !== undefined && typeof apple !== "boolean")
    throw new DiagnosticError(HAMUR_E6201, { subject: "pwa.icons.apple", expected: "a boolean", shown: shown(apple) })
  if (
    sizes !== undefined &&
    !(
      Array.isArray(sizes) &&
      sizes.length > 0 &&
      sizes.every((size) => Number.isInteger(size) && size >= 48 && size <= 1024)
    )
  ) {
    throw new DiagnosticError(HAMUR_E6201, {
      subject: "pwa.icons.sizes",
      expected: "a non-empty array of integers from 48 to 1024",
      shown: shown(sizes),
    })
  }
  return {
    source,
    ...(maskable === undefined ? {} : { maskable }),
    sizes: sizes === undefined ? DEFAULT_SIZES : [...new Set(sizes as number[])].toSorted((a, b) => a - b),
    apple: apple ?? true,
  }
}

/** Checks the `pwa` key and fills its defaults. */
export function resolveOptions(input: PwaOptions | undefined): ResolvedPwaOptions {
  const { registerType = "prompt", icons } = input ?? {}
  if (registerType !== "prompt" && registerType !== "autoUpdate")
    throw new DiagnosticError(HAMUR_E6201, {
      subject: "pwa.registerType",
      expected: '"prompt" or "autoUpdate"',
      shown: shown(registerType),
    })
  return { registerType, icons: resolveIcons(icons) }
}
