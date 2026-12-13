const NOINDEX_TOKENS = new Set(["noindex", "none"])

/** Whether a robots meta `content` or an `X-Robots-Tag` value holds `noindex` or `none`, its tokens split on `,` and white space, case-insensitive. */
export function holdsNoindex(value: string): boolean {
  return value.split(/[,\s]+/).some((token) => NOINDEX_TOKENS.has(token.toLowerCase()))
}
