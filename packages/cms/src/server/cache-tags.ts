const TAG_MAX = 256

const part = (value: string) => encodeURIComponent(value)

/** The cache tag of a site's rows of one collection, each part percent-encoded, so every id makes a valid tag. */
export const collectionTag = (tenant: string, collection: string): string => `cms:${part(tenant)}:${part(collection)}`

/** The cache tag of one entry; `undefined` past the 256 characters of a tag, where the collection's tag, always set beside it, reaches the entry. */
export function entryTag(tenant: string, collection: string, id: string): string | undefined {
  const tag = `${collectionTag(tenant, collection)}:${part(id)}`
  return tag.length <= TAG_MAX ? tag : undefined
}

/** The cache tags of an entry's event: its collection's list and the entry itself. */
export function entryTags(tenant: string, collection: string, id: string): string[] {
  const tag = entryTag(tenant, collection, id)
  return tag === undefined ? [collectionTag(tenant, collection)] : [collectionTag(tenant, collection), tag]
}

/**
 * The cache tag of the comments of one entry; past the 256 characters of a tag the one of every entry whose own is too long.
 */
export function commentsTag(tenant: string, collection: string, id: string): string {
  const all = `cms:${part(tenant)}:comments`
  const tag = `${all}:${part(collection)}:${part(id)}`
  return tag.length <= TAG_MAX ? tag : all
}

/** The cache tag of a site's settings and singletons. */
export const settingsTag = (tenant: string): string => `cms:${part(tenant)}:settings`

/** The cache tags of everything that shows a collection or leaves it out, for a change of who reads it. */
export const readTags = (tenant: string, collection: string): string[] => [
  settingsTag(tenant),
  collectionTag(tenant, collection),
  menusTag(tenant),
]

/** The cache tag of a site's media library, of every answer that shows a file of it. */
export const mediaTag = (tenant: string): string => `cms:${part(tenant)}:media`

/** The cache tag of every answer that asked for a file the library did not have, which an upload that ends may bring. */
export const missingMediaTag = (tenant: string): string => `${mediaTag(tenant)}-missing`

/** The cache tag of a site's menus. */
export const menusTag = (tenant: string): string => `cms:${part(tenant)}:menus`
