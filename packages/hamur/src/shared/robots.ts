/** A robots meta `content` or an `X-Robots-Tag` value that holds `noindex` or `none`, its tokens split on `,` and white space, case-insensitive. */
export const NOINDEX = /(^|[,\s])(noindex|none)($|[,\s])/i
