import { useLogger, useStorage, type HamurEvent } from "hamur/server"
import { cdnPurgeState, purgeCdn } from "hamur/server/internal"

export const NO_PURGE =
  "The CDN could not be purged, since server.cdnPurge has no credentials: it may go on serving copies made before this change until they expire."

/** Before `<tenant>:<uuid>`, one for each purge to come, so the end of one never drops a later one. */
const KEY = "cms:cdn:"
/** How long another instance may answer with the tenant it looked up before the change, in ms. */
const LOOKUP = 30_000

type CdnLog = { error(error: unknown, message: string): void }

const purge = (tenant: string) => purgeCdn([`hamur:tenant:${tenant}`], "expire")

const failed = (log: CdnLog, tenant: string, error: unknown) =>
  log.error(error, `cms: the CDN copies of site ${JSON.stringify(tenant)} were not purged`)

/** Leaves `cms:due` a purge of `tenant`. Before a change is written, it is there also when nothing after the write runs. */
export async function notePurge(event: HamurEvent, tenant: string): Promise<void> {
  if (cdnPurgeState() !== "ready") return
  try {
    await useStorage("data").setItem(`${KEY}${tenant}:${crypto.randomUUID()}`, Date.now())
  } catch (error) {
    failed(useLogger(event).child({ name: "cms" }), tenant, error)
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
  await notePurge(event, tenant)
  event.waitUntil(purge(tenant))
  return undefined
}

/** The purges `notePurge` left that are old enough, one for each site, until the time `until`; one that fails stays for the next call. */
export async function purgeAgain({ until, log }: { until: number; log: CdnLog }): Promise<void> {
  if (cdnPurgeState() !== "ready") return
  const storage = useStorage("data")
  const due = new Map<string, string[]>()
  for (const key of await storage.getKeys(KEY)) {
    if (Date.now() >= until) return
    const tenant = key.slice(KEY.length).split(":")[0]!
    try {
      const at = await storage.getItem<number>(key)
      if (typeof at === "number" && Date.now() - at >= LOOKUP) due.set(tenant, [...(due.get(tenant) ?? []), key])
    } catch (error) {
      failed(log, tenant, error)
    }
  }
  for (const [tenant, keys] of due) {
    if (Date.now() >= until) return
    try {
      if (await purge(tenant)) for (const key of keys) await storage.removeItem(key)
    } catch (error) {
      failed(log, tenant, error)
    }
  }
}
