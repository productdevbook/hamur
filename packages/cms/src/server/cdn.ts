import { createError, useLogger, useStorage, type HamurEvent } from "hamur/server"
import { cdnPurgeState, purgeCdn, tenantAnswerLife } from "hamur/server/internal"

export const NO_PURGE =
  "The CDN could not be purged, since server.cdnPurge has no credentials: it may go on serving copies made before this change until they expire."
const NOT_KEPT = "Nothing changed: the purge of the CDN's copies could not be kept in the data storage mount. Try again"

/** Before `<tenant>:<time>:<uuid>`, one for each purge to come, so the end of one never drops a later one, and no value is read to find those due. */
const KEY = "cms:cdn:"
/** The sites one purge names, as many tags as one request to Vercel takes. */
const BATCH = 16

type CdnLog = { error(error: unknown, message: string): void }

const tagOf = (tenant: string) => `hamur:tenant:${tenant}`

const logOf = (event: HamurEvent): CdnLog => useLogger(event).child({ name: "cms" })

const mark = (tenant: string) =>
  useStorage("data").setItem(`${KEY}${tenant}:${Date.now()}:${crypto.randomUUID()}`, true)

/**
 * Leaves `cms:due` a purge of `tenant` before a change of its address is written, so it is there also when nothing after the write
 * runs. A 503 when it cannot be kept: the change must not be written then.
 */
export async function notePurge(event: HamurEvent, tenant: string): Promise<void> {
  if (cdnPurgeState() !== "ready") return
  try {
    await mark(tenant)
  } catch (error) {
    logOf(event).error(error, `cms: the purge of the CDN copies of site ${JSON.stringify(tenant)} could not be kept`)
    throw createError({ status: 503, message: NOT_KEPT })
  }
}

/**
 * Purges the answers the preset's CDN keeps of `tenant`, after its address, its name, a domain of its or its status changed, and leaves
 * `cms:due` a second purge for when every instance has asked the tenant source again. The change is committed, so a failure is logged.
 * Resolves `NO_PURGE` when the CDN keeps answers and nothing can purge them.
 */
export async function purgeSite(event: HamurEvent, tenant: string): Promise<string | undefined> {
  const state = cdnPurgeState()
  if (state !== "ready") return state === "none" ? undefined : NO_PURGE
  try {
    await mark(tenant)
  } catch (error) {
    logOf(event).error(
      error,
      `cms: the second purge of the CDN copies of site ${JSON.stringify(tenant)} could not be kept`,
    )
  }
  event.waitUntil(purgeCdn([tagOf(tenant)], "expire"))
  return undefined
}

/**
 * Runs the purges left behind that are due, the oldest first and `BATCH` sites at a time, until the time `until`. The marks of a batch
 * go once it worked, so each call gets further, and those of one that failed stay for the next.
 */
export async function purgeAgain({ until, log }: { until: number; log: CdnLog }): Promise<void> {
  if (cdnPurgeState() !== "ready") return
  const storage = useStorage("data")
  const before = Date.now() - tenantAnswerLife()
  const due = (await storage.getKeys(KEY))
    .map((key) => {
      const [tenant, at] = key.slice(KEY.length).split(":")
      return { key, tenant: tenant!, at: Number(at) }
    })
    .filter(({ at }) => at <= before)
    .sort((one, two) => one.at - two.at)
  const marks = Map.groupBy(due, ({ tenant }) => tenant)
  const sites = [...marks.keys()]
  for (let start = 0; start < sites.length && Date.now() < until; start += BATCH) {
    const batch = sites.slice(start, start + BATCH)
    try {
      if (await purgeCdn(batch.map(tagOf), "expire"))
        await Promise.all(batch.flatMap((site) => marks.get(site)!.map(({ key }) => storage.removeItem(key))))
    } catch (error) {
      log.error(error, `cms: the purges of the CDN copies of sites ${batch.join(", ")} could not be ended`)
    }
  }
}
