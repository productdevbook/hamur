/** `SOURCE_DATE_EPOCH` in seconds, `undefined` when unset or empty; any other value than a whole number from 0 throws. */
export function sourceDateEpoch(env: Record<string, string | undefined>): number | undefined {
  const value = env.SOURCE_DATE_EPOCH
  if (value === undefined || value === "") return undefined
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)))
    throw new Error(`SOURCE_DATE_EPOCH must be a whole number of seconds since 1970 (got ${JSON.stringify(value)})`)
  return Number(value)
}
