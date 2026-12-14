import type { PwaIcons, PwaOptions } from "./types.ts"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E6201 } from "./diagnostics/HAMUR_E6201.ts"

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

function fail(message: string): never {
  throw new DiagnosticError(HAMUR_E6201, { text: message })
}

function resolveIcons(value: unknown): ResolvedPwaOptions["icons"] {
  if (value === undefined || value === false) return false
  if (!isObject(value)) fail(`pwa.icons must be an object or false (got ${shown(value)})`)
  for (const key of Object.keys(value))
    if (!ICON_KEYS.includes(key)) fail(`pwa.icons.${key} is not an option; use ${ICON_KEYS.join(", ")}`)
  const { source, maskable, sizes, apple } = value as Partial<Record<keyof PwaIcons, unknown>>
  if (typeof source !== "string" || source === "") fail(`pwa.icons.source must be a file path (got ${shown(source)})`)
  if (maskable !== undefined && (typeof maskable !== "string" || maskable === ""))
    fail(`pwa.icons.maskable must be a file path (got ${shown(maskable)})`)
  if (apple !== undefined && typeof apple !== "boolean") fail(`pwa.icons.apple must be a boolean (got ${shown(apple)})`)
  if (
    sizes !== undefined &&
    !(
      Array.isArray(sizes) &&
      sizes.length > 0 &&
      sizes.every((size) => Number.isInteger(size) && size >= 48 && size <= 1024)
    )
  ) {
    fail(`pwa.icons.sizes must be a non-empty array of integers from 48 to 1024 (got ${shown(sizes)})`)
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
    fail(`pwa.registerType must be "prompt" or "autoUpdate" (got ${shown(registerType)})`)
  return { registerType, icons: resolveIcons(icons) }
}
