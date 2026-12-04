/** The response status and status text a write may set; both sides of `setResponseStatus` take them from here. */
export function checkedStatus(code: number, text?: string): { status: number; statusText: string | undefined } {
  if (!Number.isInteger(code) || code < 200 || code > 599) throw new RangeError(`Invalid status code ${code}`)
  if (text !== undefined && /[\r\n\0]/.test(text)) throw new TypeError("Status text must not contain CR, LF or NUL")
  return { status: code, statusText: text }
}
