/** The pathname below `baseURL` (always starting with `/`), or undefined when it lies outside it. */
export function stripBase(pathname: string, baseURL: string): string | undefined {
  let end = baseURL.length
  while (end > 0 && baseURL.charCodeAt(end - 1) === 47) end--
  if (end === 0) return pathname
  const base = baseURL.slice(0, end)
  if (pathname === base) return "/"
  return pathname.startsWith(`${base}/`) ? pathname.slice(base.length) : undefined
}
