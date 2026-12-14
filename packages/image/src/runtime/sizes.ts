import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E6023 } from "hamur/diagnostics/image/HAMUR_E6023"

/** `"100vw md:50vw"`, or the same as `{ md: "50vw" }` where the narrowest entry also holds below its screen; a number is pixels. */
export type SizesInput = string | Readonly<Record<string, string | number>>

export interface SizesPlan {
  /** The `sizes` attribute. */
  attribute: string
  /** The slot width in CSS pixels of each range, ascending by range. */
  slots: number[]
}

interface Size {
  value: number
  unit: "vw" | "px"
}

const SIZE = /^(\d+(?:\.\d+)?)(vw|px)?$/
const PIXELS = /^\d+$/

const text = (size: Size): string => `${size.value}${size.unit}`

/** `[<screen>:]<size>` entries, `<screen>` a key of `screens` or a number of pixels; the attribute lists the conditions largest first and each slot is the widest viewport of its range times its size. */
export function planSizes(input: SizesInput, screens: Record<string, number>): SizesPlan {
  const sizes =
    typeof input === "string"
      ? input
      : Object.entries(input)
          .map(([screen, size]) => `${screen}:${size}`)
          .join(" ")
  const fail = (message: string): never => {
    throw new DiagnosticError(HAMUR_E6023, { sizes: JSON.stringify(sizes), problem: message })
  }
  let base: Size | undefined
  const named = new Map<string, Size>()
  for (const token of sizes.trim().split(/\s+/)) {
    const colon = token.indexOf(":")
    const screen = colon < 0 ? undefined : token.slice(0, colon)
    const match = SIZE.exec(colon < 0 ? token : token.slice(colon + 1))
    if (!match) return fail(": a size is <n>vw, <n>px or <n>")
    const size: Size = { value: Number(match[1]), unit: match[2] === "vw" ? "vw" : "px" }
    if (screen === undefined) {
      if (base) fail(" has two sizes without a screen")
      base = size
      continue
    }
    if (!Object.hasOwn(screens, screen) && !(PIXELS.test(screen) && Number(screen) > 0))
      return fail(`: ${JSON.stringify(screen)} is not a key of image.screens or a number of pixels`)
    if (named.has(screen)) return fail(` names ${screen} twice`)
    named.set(screen, size)
  }
  const ranged = [...named]
    .map(([screen, size]) => ({ min: Object.hasOwn(screens, screen) ? screens[screen]! : Number(screen), size }))
    .sort((a, b) => a.min - b.min)
  const ranges: { min: number; size: Size }[] = [{ min: 0, size: base ?? ranged[0]!.size }, ...ranged]
  const widest = Math.max(...Object.values(screens))
  const slots = ranges.map(({ min, size }, i) => {
    if (size.unit === "px") return size.value
    const viewport = i + 1 < ranges.length ? ranges[i + 1]!.min : Math.max(widest, min)
    return (size.value / 100) * viewport
  })
  const conditions = ranges
    .slice(1)
    .reverse()
    .map(({ min, size }) => `(min-width: ${min}px) ${text(size)}`)
  return { attribute: [...conditions, text(ranges[0]!.size)].join(", "), slots }
}
