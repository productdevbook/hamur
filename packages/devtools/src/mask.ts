/** What `api/config` shows in place of a private runtime config value until it is revealed. */
export const MASKED = "••••"
export const TOO_DEEP = "[Max depth]"
export const CIRCULAR = "[Circular]"
/** `REDACTED` of `hamur/kit`, written out because the panel bundle cannot import the kit. */
export const REDACTED_TEXT = "[redacted]"

const LOSSY = /^\[Function .*\]$|^-?\d+n$/

/** True when `value` holds text the serializer wrote in place of a value, which an edit must not write back. */
export function holdsPlaceholder(value: unknown): boolean {
  if (typeof value === "string")
    return value === REDACTED_TEXT || value === TOO_DEEP || value === CIRCULAR || LOSSY.test(value)
  if (typeof value !== "object" || value === null) return false
  return Object.values(value).some(holdsPlaceholder)
}
