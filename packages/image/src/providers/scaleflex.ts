import type { ImageFit, ImageModifiers } from "../types.ts"

export const SCALEFLEX_FITS: Partial<Record<ImageFit, string>> = {
  cover: "crop",
  contain: "fit",
  inside: "bound",
  outside: "boundmin",
}

/** The query Cloudimage and Filerobot share: `w`, `h`, `func`, `q` and `force_format`. `func` needs both sizes, as `cover` and `contain` have no box without them. */
export function scaleflexQuery(m: ImageModifiers): string[] {
  const query: string[] = []
  if (m.width !== undefined) query.push(`w=${m.width}`)
  if (m.height !== undefined) query.push(`h=${m.height}`)
  if (m.fit !== undefined && SCALEFLEX_FITS[m.fit] !== undefined && m.width !== undefined && m.height !== undefined)
    query.push(`func=${SCALEFLEX_FITS[m.fit]}`)
  if (m.quality !== undefined) query.push(`q=${m.quality}`)
  if (m.format !== undefined) query.push(`force_format=${m.format}`)
  return query
}
