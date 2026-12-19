import type { HamurEvent } from "hamur/server"
import { clearMemo } from "hamur/server/internal"
import { entryChanges, openCollection, type OpenCollection } from "./admin/api.ts"
import type { AdminDeps } from "./admin/types.ts"
import { memberOf } from "./content-api.ts"
import type { EntryReview, EntryStatus } from "./publish.ts"
import { refuseSuspended, writeDeps } from "./site-writes.ts"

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
  /** A draft; `id` is a UUID when it is left out. With `translationOf`, an entry of the collection, it is its translation in `locale`. */
  create(
    entry: CmsEntryInput & { id?: string; locale?: string; translationOf?: string; data: Record<string, unknown> },
  ): Promise<{ id: string; version: number }>
  update(id: string, change: CmsEntryInput & { version: number }): Promise<{ version: number }>
  /** From `at`, scheduled when it is in the future, until `until`. */
  publish(
    id: string,
    options: { version: number; at?: Date | string; until?: Date | string | null },
  ): Promise<{ version: number; status: EntryStatus }>
  unpublish(id: string, options: { version: number }): Promise<{ version: number; status: EntryStatus }>
  /** Moves the dates of a scheduled or published entry: `at` while it is ahead, and `until`, `null` for no end. */
  schedule(
    id: string,
    options: { version: number; at?: Date | string; until?: Date | string | null },
  ): Promise<{ version: number; status: EntryStatus }>
  /** Asks for the review of a draft, or sends one that waits back with a `note`; a `publish` approves it. */
  review(
    id: string,
    options: { version: number; review: "requested" } | { version: number; review: "changes"; note: string },
  ): Promise<{ version: number; review: EntryReview }>
  /** To the trash; the version is the one `restore` takes. */
  delete(id: string, options: { version: number; purge?: false }): Promise<{ version: number }>
  /** An entry in the trash for good. */
  delete(id: string, options: { version: number; purge: true }): Promise<void>
  /** Out of the trash, in the status it had. */
  restore(id: string, options: { version: number }): Promise<{ version: number; status: EntryStatus }>
}

type Sent = Record<string, unknown>

/** What is sent, as JSON holds it: what the routes check. An invalid `Date`, which JSON holds as `null`, is refused. */
function sent(value: object): Sent {
  const paths = new Map<unknown, string>()
  const text = JSON.stringify(value, function (this: Record<string, unknown>, key: string, held: unknown) {
    const above = paths.get(this)
    const path = above ? `${above}.${key}` : key
    const given = this[key]
    if (given instanceof Date && Number.isNaN(given.getTime()))
      throw new TypeError(`cmsEntry: ${path} is an invalid Date`)
    if (typeof held === "object" && held !== null) paths.set(held, path)
    return held
  })
  return JSON.parse(text) as Sent
}

/**
 * `cmsEntry` over `deps`: the checks and writes of the routes for the user of `event`, whose refusals it throws. Each change is decided as
 * one of a request of its own is, and what the request reads after it sees it.
 */
export function createEntryWriter(event: HamurEvent, collection: string, deps: AdminDeps): CmsEntryWriter {
  async function change<T>(run: (open: OpenCollection) => Promise<T>): Promise<T> {
    clearMemo(event)
    try {
      const user = await memberOf(event, deps)
      await refuseSuspended(event, deps)
      return await run(await openCollection(event, writeDeps(event, deps), user, collection))
    } finally {
      clearMemo(event)
    }
  }
  return {
    create: (entry) => change((open) => entryChanges.create(open, sent(entry))),
    update: (id, edit) =>
      change(async (open) => {
        const { version } = await entryChanges.update(open, id, sent(edit))
        return { version }
      }),
    publish: (id, options) => change((open) => entryChanges.publish(open, id, sent(options))),
    unpublish: (id, options) => change((open) => entryChanges.unpublish(open, id, sent(options))),
    schedule: (id, options) => change((open) => entryChanges.schedule(open, id, sent(options))),
    review: (id, options) => change((open) => entryChanges.review(open, id, sent(options))),
    delete: (id: string, { purge = false, ...options }: { version: number; purge?: boolean }): Promise<any> =>
      change(async (open) => {
        if (purge) return void (await entryChanges.purge(open, id, sent(options)))
        const { version } = await entryChanges.trash(open, id, sent(options))
        return { version }
      }),
    restore: (id, options) => change((open) => entryChanges.restore(open, id, sent(options))),
  }
}
