import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
/** The last second a `Date` holds. */
const MAX_EPOCH = 8_640_000_000_000

/** `SOURCE_DATE_EPOCH` in seconds, `undefined` when unset or empty; any other value than a whole number from 0 to the last second a `Date` holds throws. */
export function sourceDateEpoch(env: Record<string, string | undefined>): number | undefined {
  const value = env.SOURCE_DATE_EPOCH
  if (value === undefined || value === "") return undefined
  if (!/^\d+$/.test(value) || Number(value) > MAX_EPOCH)
    throw new DiagnosticError(
      "HAMUR_E1386",
      diagnostic("HAMUR_E1386", { max: MAX_EPOCH, value: JSON.stringify(value) }),
    )
  return Number(value)
}
