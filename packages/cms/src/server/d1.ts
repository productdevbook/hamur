/** The values D1 binds in one statement. */
export const D1_MAX_VALUES = 100

/** The bytes D1 takes in a `LIKE` pattern. */
const D1_MAX_PATTERN = 50

/** The limits `toSql` keeps to: both of D1, the one connector that has `maxValues`, or none. */
export const sqlLimits = (maxValues: number | undefined): { maxValues?: number; maxPattern?: number } =>
  maxValues === undefined ? {} : { maxValues, maxPattern: D1_MAX_PATTERN }
