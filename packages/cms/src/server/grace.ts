import { timeOf } from "./publish.ts"

const DAY = 86_400_000

/** The `deleted_at` of a site whose removal began: no restore takes it back, and each `cms:purge` goes on with it. */
export const CLAIMED = new Date(0)

export const removalBegan = (deletedAt: unknown): boolean => timeOf(deletedAt) <= CLAIMED.getTime() + DAY

/** A site deleted at this time or before it is past its days of grace at `now`. */
export const graceEnd = (graceDays: number, now: Date): Date => new Date(now.getTime() - graceDays * DAY)

/** When the rows and the media of a site deleted at `deletedAt` go. */
export const removalOf = (deletedAt: unknown, graceDays: number): string =>
  new Date(timeOf(deletedAt) + graceDays * DAY).toISOString()
