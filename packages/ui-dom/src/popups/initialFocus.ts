/**
 * An `initialFocus` value with `fallback` wherever Popover would take its own default (the first
 * tabbable element, or the popup on touch).
 */
export function withInitialFocus(value: unknown, fallback: () => Element) {
  if (value === undefined || value === true) return fallback
  if (typeof value !== 'function') return value
  return (type: string) => {
    const resolved = value(type)
    return resolved === true || resolved === null ? fallback() : resolved
  }
}
