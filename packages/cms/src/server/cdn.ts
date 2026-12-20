import { createError, useLogger, useStorage, type HamurEvent } from "hamur/server"
import { cdnPurgeState, expireTags, purgeCdn, tenantAnswerLife } from "hamur/server/internal"
import { readTags } from "./cache-tags.ts"

export const NO_PURGE =
  "The CDN could not be purged, since server.cdnPurge has no credentials: it may go on serving copies made before this change until they expire."

/** `NO_PURGE` when the CDN keeps answers and nothing can purge them. */
export function purgeNotice(): string | undefined {
  const state = cdnPurgeState()
  return state === "none" || state === "ready" ? undefined : NO_PURGE
}

/**
 * Drops what the caches and the CDN hold of a collection whose readers changed; throws while one of them still may. A CDN without
 * credentials is not waited for, since no retry could purge it: `purgeNotice` tells who made the change.
 */
export async function dropReads(tenant: string, collection: string): Promise<void> {
  const tags = readTags(tenant, collection)
  const isSent = await expireTags(tags)
  // expireTags purges the CDN as well, but tells nobody whether that worked.
  if ((await purgeCdn(tags, "expire")) === false) throw new Error("the CDN did not purge its copies")
  if (!isSent) throw new Error("server.pubsub could not tell the other instances")
}

const NOT_KEPT = "Nothing changed: the purge of the CDN's copies could not be kept in the data storage mount. Try again"

/**
 * Before `<tenant>:<from>:<until>:<uuid>`, one for each change, so the end of one never drops a later one, and no value is read to
 * find those due. The change is committed between the two times: a purge runs for it from the first on, and the last one, which
 * ends it, is due after the second.
 */
const KEY = "cms:cdn:"
/** The longest a change takes from its mark to its commit, past what any platform lets a request run. */
const WRITE_MAX = 3_600_000
/** The sites one purge names, as many tags as one request to Vercel takes. */
const BATCH = 16

type CdnLog = { error(error: unknown, message: string): void }

const tagOf = (tenant: string) => `hamur:tenant:${tenant}`

const logOf = (event: HamurEvent): CdnLog => useLogger(event).child({ name: "cms" })

async function mark(tenant: string, length: number): Promise<string> {
  const from = Date.now()
  const key = `${KEY}${tenant}:${from}:${from + length}:${crypto.randomUUID()}`
  await useStorage("data").setItem(key, true)
  return key
}

/**
 * Leaves `cms:due` the purges of `tenant` before a change of its address is written, so they are there also when nothing after the
 * write runs, and resolves the mark, which `purgeSite` or `dropPurge` takes. A 503 when it cannot be kept: the change must not be
 * written then.
 */
export async function notePurge(event: HamurEvent, tenant: string): Promise<string | undefined> {
  if (cdnPurgeState() !== "ready") return undefined
  try {
    return await mark(tenant, WRITE_MAX)
  } catch (error) {
    logOf(event).error(error, `cms: the purge of the CDN copies of site ${JSON.stringify(tenant)} could not be kept`)
    throw createError({ status: 503, message: NOT_KEPT })
  }
}

/** Ends the mark of a change that was not written, or that has one counted from its commit. One that stays only purges more often. */
export async function dropPurge(event: HamurEvent, noted: string | undefined): Promise<void> {
  if (noted === undefined) return
  try {
    await useStorage("data").removeItem(noted)
  } catch (error) {
    logOf(event).error(error, `cms: the mark ${noted} could not be removed; cms:due ends it within two hours`)
  }
}

/**
 * Purges the answers the preset's CDN keeps of `tenant`, after its address, its name, a domain of its or its status changed, and leaves
 * `cms:due` a second purge for when every instance has asked the tenant source again, in place of the mark `noted` before the write,
 * which stays when the new one cannot be kept. The change is committed, so a failure is logged.
 * Resolves `NO_PURGE` when the CDN keeps answers and nothing can purge them.
 */
export async function purgeSite(
  event: HamurEvent,
  tenant: string,
  noted: string | undefined,
): Promise<string | undefined> {
  const state = cdnPurgeState()
  if (state !== "ready") return state === "none" ? undefined : NO_PURGE
  try {
    await mark(tenant, 0)
    await dropPurge(event, noted)
  } catch (error) {
    logOf(event).error(
      error,
      `cms: the second purge of the CDN copies of site ${JSON.stringify(tenant)} could not be counted from the change; the mark made before it stays`,
    )
  }
  event.waitUntil(purgeCdn([tagOf(tenant)], "expire"))
  return undefined
}

/**
 * Runs the purges left behind that are due, those that end first before the others and `BATCH` sites at a time, until the time `until`. The
 * marks of a batch that can end go once it worked, so each call gets further, and those of one that failed stay for the next.
 */
export async function purgeAgain({ until, log }: { until: number; log: CdnLog }): Promise<void> {
  if (cdnPurgeState() !== "ready") return
  const storage = useStorage("data")
  const before = Date.now() - tenantAnswerLife()
  const due = (await storage.getKeys(KEY))
    .map((key) => {
      const [tenant, from, last] = key.slice(KEY.length).split(":")
      return { key, tenant: tenant!, from: Number(from), until: Number(last) }
    })
    .filter(({ from }) => from <= before)
    .sort((one, two) => one.until - two.until)
  const marks = Map.groupBy(due, ({ tenant }) => tenant)
  const sites = [...marks.keys()]
  for (let start = 0; start < sites.length && Date.now() < until; start += BATCH) {
    const batch = sites.slice(start, start + BATCH)
    try {
      if (await purgeCdn(batch.map(tagOf), "expire"))
        await Promise.all(
          batch
            .flatMap((site) => marks.get(site)!)
            .filter((mark) => mark.until <= before)
            .map(({ key }) => storage.removeItem(key)),
        )
    } catch (error) {
      log.error(error, `cms: the purges of the CDN copies of sites ${batch.join(", ")} could not be ended`)
    }
  }
}
