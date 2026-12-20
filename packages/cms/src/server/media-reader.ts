/// <reference path="../env.d.ts" />
import type { Database } from "@hamur/db"
import { cacheTag, createError, prerenderRoutes, useSiteConfig, type HamurEvent } from "hamur/server"
import { isCacheFork, isPrerender } from "hamur/server/internal"
import type { CmsMedia } from "../types.ts"
import { mediaTag, missingMediaTag } from "./cache-tags.ts"
import { isMediaId, type MediaUrls } from "./media-url.ts"
import { mediaOf } from "./media.ts"

type Files = ReadonlyMap<string, CmsMedia>

export interface MediaReader {
  /** The files of `ids` a visitor of the request's site may read, by id. */
  files(event: HamurEvent, ids: readonly string[]): Promise<Files>
  /** `useMedia`. */
  one(event: HamurEvent, id: string | null | undefined): Promise<CmsMedia | null>
}

/**
 * The library as pages read it. The calls of one request made before the query starts, at the next macrotask, share it, and nothing is
 * remembered after it. In a cache fork the answer is tagged `cms:<tenant>:media` first, also when it has no file, and
 * `cms:<tenant>:media-missing` when a file is not there, which is then asked for again, since its upload may have ended meanwhile. A static
 * build hands each URL it gives out to the prerender, which writes the file; a prerendered page of any other preset is refused, since it
 * never shows a change.
 */
export function createMediaReader({
  database,
  urls,
  isStatic = false,
}: {
  database(tenant: string): Database
  urls(): MediaUrls
  isStatic?: boolean
}): MediaReader {
  const open = new WeakMap<HamurEvent, { ids: Set<string>; files: Promise<Files> }>()
  const refuse = (event: HamurEvent) => {
    if (!isStatic && (import.meta.prerender === true || isPrerender(event.request)))
      throw createError({
        status: 500,
        message: `${event.url.pathname} was prerendered and read the media library; a prerendered file never shows a change; remove prerender from its route rule or use swr`,
      })
  }
  async function read(event: HamurEvent, ids: ReadonlySet<string>): Promise<Files> {
    await new Promise((resolve) => setTimeout(resolve, 0))
    open.delete(event)
    const { tenant } = useSiteConfig(event)
    const isCached = isCacheFork(event)
    if (isCached) await cacheTag(event, mediaTag(tenant))
    const library = { db: database(tenant), tenant, urls: urls() }
    let files = await mediaOf(library, [...ids])
    const missing = [...ids].filter((id) => !files.has(id))
    if (isCached && missing.length) {
      await cacheTag(event, missingMediaTag(tenant))
      files = new Map([...files, ...(await mediaOf(library, missing))])
    }
    if (isStatic) prerenderRoutes(event, ...[...files.values()].map(({ url }) => url))
    return files
  }
  async function files(event: HamurEvent, ids: readonly string[]): Promise<Files> {
    refuse(event)
    const asked = ids.filter(isMediaId)
    if (!asked.length) return new Map()
    let batch = open.get(event)
    if (!batch) {
      const waiting = new Set<string>()
      batch = { ids: waiting, files: read(event, waiting) }
      open.set(event, batch)
    }
    for (const id of asked) batch.ids.add(id)
    return batch.files
  }
  return {
    files,
    one: async (event, id) => (await files(event, id ? [id] : [])).get(id!) ?? null,
  }
}
