/** The last second a `Date` holds. */
const MAX_EPOCH = 8_640_000_000_000

/** `SOURCE_DATE_EPOCH` in seconds, `undefined` when unset or empty; any other value than a whole number from 0 to the last second a `Date` holds throws. */
export function sourceDateEpoch(env: Record<string, string | undefined>): number | undefined {
  const value = env.SOURCE_DATE_EPOCH
  if (value === undefined || value === "") return undefined
  if (!/^\d+$/.test(value) || Number(value) > MAX_EPOCH)
    throw new Error(
      `SOURCE_DATE_EPOCH must be a whole number of seconds since 1970, at most ${MAX_EPOCH} (got ${JSON.stringify(value)})`,
    )
  return Number(value)
}
