/** The decoded value of the cookie `key` in a `Cookie` header, `null` when absent or malformed. */
export function readCookie(cookieHeader: string | null | undefined, key: string): string | null {
  if (!cookieHeader) return null
  for (const entry of cookieHeader.split(';')) {
    const index = entry.indexOf('=')
    if (index < 0 || entry.slice(0, index).trim() !== key) continue
    try {
      return decodeURIComponent(entry.slice(index + 1).trim())
    } catch {
      return null
    }
  }
  return null
}

/** The `document.cookie` assignment of a value: a year, the whole site, `SameSite=Lax`. */
export const createCookie = (key: string, value: string) =>
  `${key}=${encodeURIComponent(value)}; path=/; max-age=31536000; SameSite=Lax`
