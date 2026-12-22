const MAX_LIMIT = 1_000_000
const MAX_WINDOW = 86_400

const inRange = (value: unknown, max: number) =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= max

/** The range problems of `limit` and `window` as `[field, problem]`, shared by the step and the route rule. */
export function rateLimitProblems(options: { limit?: unknown; window?: unknown }): Array<[string, string]> {
  return [
    ...(inRange(options.limit, MAX_LIMIT)
      ? []
      : [["limit", `must be an integer from 1 to ${MAX_LIMIT}`] as [string, string]]),
    ...(inRange(options.window, MAX_WINDOW)
      ? []
      : [["window", `must be an integer of seconds from 1 to ${MAX_WINDOW}`] as [string, string]]),
  ]
}

/** RFC 7617 §2: the realm is a quoted string, which has no room for `"` or `\`; a header value holds only Latin-1. */
export function realmProblem(realm: unknown): string | undefined {
  if (typeof realm !== "string") return "must be a string"
  return /["\\]|[^\u0020-\u007e\u00a0-\u00ff]/.test(realm)
    ? 'must not contain ", \\, a control character or a character above U+00FF'
    : undefined
}

/** A `timeout` in seconds, of a handler or a route rule. */
export const isTimeout = (value: unknown): value is number => typeof value === "number" && value > 0 && value <= 86400
