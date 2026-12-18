import type { HamurEvent } from "hamur/server"
import { entryChanges, openCollection, type OpenCollection } from "./admin/api.ts"
import type { AdminDeps } from "./admin/types.ts"
import { memberOf } from "./content-api.ts"
import type { EntryStatus } from "./publish.ts"

/** The fields of an entry `cmsEntry` writes. */
export interface CmsEntryInput {
  /** An app path; `null` for none. */
  path?: string | null
  /** The fields of the collection, which its schema checks. */
  data?: Record<string, unknown>
  /** The Markdown AST. */
  body?: unknown
}

/** The changes of the entries of one collection; each takes the `version` the entry was read at. */
export interface CmsEntryWriter {
  /** A draft; `id` is a UUID when it is left out. */
  create(
    entry: CmsEntryInput & { id?: string; locale?: string; data: Record<string, unknown> },
  ): Promise<{ id: string; version: number }>
  update(id: string, change: CmsEntryInput & { version: number }): Promise<{ version: number }>
  /** From `at`, scheduled when it is in the future, until `until`. */
  publish(
    id: string,
    options: { version: number; at?: Date | string; until?: Date | string | null },
  ): Promise<{ version: number; status: EntryStatus }>
  unpublish(id: string, options: { version: number }): Promise<{ version: number; status: EntryStatus }>
  /** To the trash; with `purge`, an entry in the trash for good. */
  delete(id: string, options: { version: number; purge?: boolean }): Promise<void>
}

type Sent = Record<string, unknown>

/** What is sent, as JSON holds it: what the routes check. */
const sent = (value: object): Sent => JSON.parse(JSON.stringify(value)) as Sent

/** `cmsEntry` over `deps`: the checks and writes of the routes for the user of `event`, whose refusals it throws. */
export function createEntryWriter(event: HamurEvent, collection: string, deps: AdminDeps): CmsEntryWriter {
  const open = async (): Promise<OpenCollection> => openCollection(event, deps, await memberOf(event, deps), collection)
  return {
    create: async (entry) => entryChanges.create(await open(), sent(entry)),
    async update(id, change) {
      const { version } = await entryChanges.update(await open(), id, sent(change))
      return { version }
    },
    publish: async (id, options) => entryChanges.publish(await open(), id, sent(options)),
    unpublish: async (id, options) => entryChanges.unpublish(await open(), id, sent(options)),
    async delete(id, { purge = false, ...options }) {
      await entryChanges[purge ? "purge" : "trash"](await open(), id, sent(options))
    },
  }
}
