import { MessageSyntaxError } from "./parse.ts"

export interface Skeleton {
  options: Record<string, unknown>
  /** The value is multiplied by this before formatting. */
  scale?: number
}

const WIDTHS: Record<string, string> = { short: "short", narrow: "narrow", "full-name": "long" }

function supportedUnit(unit: string): boolean {
  try {
    new Intl.NumberFormat("en", { style: "unit", unit })
    return true
  } catch {
    return false
  }
}

/** The tokens after `::` as `Intl.NumberFormat` options; `offset` is where `source` starts in the message. */
export function parseSkeleton(source: string, offset: number): Skeleton {
  const options: Record<string, unknown> = {}
  let scale: number | undefined
  let percent = false
  let unit: string | undefined
  let currency: string | undefined
  let width: { token: string; value: string; at: number } | undefined
  const fail = (at: number, reason: string): never => {
    throw new MessageSyntaxError(at, reason)
  }

  for (const match of source.matchAll(/\S+/g)) {
    const token = match[0]
    const at = offset + match.index
    const stem = () => fail(at, 'number skeleton stem "' + token.split("/")[0] + '" is not supported')
    let found: RegExpExecArray | null
    if (token === "percent") {
      options.style = "percent"
      percent = true
    } else if (token === "compact-short" || token === "compact-long") {
      options.notation = "compact"
      options.compactDisplay = token === "compact-short" ? "short" : "long"
    } else if (token.startsWith("unit/")) {
      unit = token.slice(5)
      if (!unit || !supportedUnit(unit)) fail(at, 'number skeleton unit "' + unit + '" is not supported')
    } else if (token.startsWith("currency/")) {
      currency = token.slice(9)
      if (!/^[A-Za-z]{3}$/.test(currency))
        fail(at, 'number skeleton currency "' + currency + '" is not a three-letter code')
      currency = currency.toUpperCase()
    } else if (token.startsWith("scale/")) {
      scale = Number(token.slice(6))
      if (token.length === 6 || !Number.isFinite(scale))
        fail(at, 'number skeleton scale "' + token.slice(6) + '" is not a number')
    } else if (token.startsWith("unit-width-")) {
      const value = token.slice(11)
      if (!Object.hasOwn(WIDTHS, value)) stem()
      width = { token, value, at }
    } else if ((found = /^\.(0*)(#*)$/.exec(token)) && token.length > 1) {
      options.minimumFractionDigits = found[1]!.length
      options.maximumFractionDigits = found[1]!.length + found[2]!.length
    } else if (token === "sign-always") options.signDisplay = "always"
    else if (token === "group-off") options.useGrouping = false
    else if (token === "integer") options.maximumFractionDigits = 0
    else stem()
  }

  if (unit !== undefined && currency !== undefined)
    fail(offset, "number skeleton cannot hold both unit/<unit> and currency/<code>")
  if (unit !== undefined) {
    options.style = "unit"
    options.unit = unit
    if (width) options.unitDisplay = WIDTHS[width.value]
  } else if (currency !== undefined) {
    options.style = "currency"
    options.currency = currency
    if (width) {
      if (width.value !== "narrow") fail(width.at, 'number skeleton stem "' + width.token + '" is not supported')
      options.currencyDisplay = "narrowSymbol"
    }
  } else if (width) fail(width.at, 'number skeleton "' + width.token + '" needs a unit/<unit> or currency/<code> stem')

  if (percent && scale === 100) scale = undefined
  return scale === undefined ? { options } : { options, scale }
}
