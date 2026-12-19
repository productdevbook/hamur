/** The hosts of this machine, which alone are sent an access token over plain http. */
export const LOOPBACK: readonly string[] = ["localhost", "127.0.0.1", "[::1]"]

/** The URL a command was given for a site, or `undefined` when it is none. */
export const siteOf = (site: string | undefined): URL | undefined => {
  const url = site === undefined ? null : URL.parse(site)
  return url && /^https?:$/.test(url.protocol) ? url : undefined
}
