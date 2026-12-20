import { isLive, type Target } from "./outline.ts"
import type { Entry, NewEntry, Site } from "./site.ts"

/** What became of a create: the draft to finish, an entry that was there, or why the site refused it. */
export type Created =
  | {
      version: number
      /** Whether another entry had its path. */
      lostPath?: boolean
      problem?: undefined
      isThere?: undefined
    }
  | { isThere: true; version?: undefined; problem?: undefined }
  | { problem: string; version?: undefined; isThere?: undefined }

/**
 * Creates the draft of `entry`. `resume` says of an entry that is there already whether it is the draft of a run that stopped, by its version. A
 * draft visitors never read gives up a path that another entry has.
 */
export async function createDraft(
  site: Site,
  collection: string,
  entry: NewEntry,
  target: Target,
  resume: (there: Entry) => number | undefined | Promise<number | undefined>,
): Promise<Created> {
  let made = await site.create(collection, entry)
  let lostPath = false
  if (made.problem !== undefined && made.status === 409) {
    // An earlier try wrote it, whose answer was lost, or it is in the trash, or another entry has its path.
    const there = await site.entry(collection, entry.id)
    if (there) {
      const version = await resume(there)
      return version === undefined ? { isThere: true } : { version }
    }
    if (made.problem.endsWith("exists already")) return { isThere: true }
    if (!isLive(target) && typeof entry.path === "string") {
      made = await site.create(collection, { ...entry, path: null })
      lostPath = true
    }
  }
  return made.problem === undefined ? { version: made.body.version, lostPath } : { problem: made.problem }
}

/** Publishes a draft, now or at its time, or puts it in the trash; resolves to why it is a draft still. */
export async function finishDraft(
  site: Site,
  collection: string,
  id: string,
  version: number,
  target: Target,
): Promise<string | undefined> {
  if (target.to === "draft") return undefined
  const isTrash = target.to === "trash"
  const answer = isTrash
    ? await site.trash(collection, id, version)
    : await site.publish(collection, id, version, target)
  if (answer.problem === undefined) return undefined
  const now = await site.entry(collection, id)
  const isDone = isTrash ? now === undefined : now !== undefined && now.status !== "draft"
  return isDone ? undefined : answer.problem
}

/**
 * Whether `there` may be the draft a run that stopped left, which is one only while it still `holds` what that run wrote. Every write after the
 * create raises the version, an ask for a review and its answer too: such a draft is an editor's to publish.
 */
export const isUnfinished = ({ status, version }: Entry, target: Target): boolean =>
  status === "draft" && version === 1 && target.to !== "draft"

/** Whether an entry of the site has the text and the fields of `written`. */
export const holds = ({ entry }: Pick<Entry, "entry">, written: Pick<NewEntry, "data" | "body">): boolean =>
  Object.entries(written.data).every(([key, value]) => Bun.deepEquals(entry[key], value)) &&
  Bun.deepEquals(entry.body ?? null, written.body ?? null)
