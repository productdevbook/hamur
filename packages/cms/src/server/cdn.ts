import { revalidateTag, useLogger, useStorage, type HamurEvent } from "hamur/server"
import { cdnPurgeState } from "hamur/server/internal"

export const NO_PURGE =
  "The CDN could not be purged, since server.cdnPurge has no credentials: it may go on serving copies made before this change until they expire."

const KEY = "cms:cdn:"
/** How long another instance may answer with the tenant it looked up before the change, in ms. */
const LOOKUP = 30_000

type CdnLog = { error(error: unknown, message: string): void }

const purge = (tenant: string) => revalidateTag(`hamur:tenant:${tenant}`, { mode: "expire" })

const failed = (log: CdnLog, tenant: string, error: unknown) =>
  log.error(error, `cms: the CDN copies of site ${JSON.stringify(tenant)} were not purged`)

/**
 * Purges the answers the preset's CDN keeps of `tenant`, after its address, its name, a domain of its or its status changed, and leaves
 * `cms:due` a second purge for when every instance has asked the tenant source again. The change is committed, so a failure is logged.
 * Resolves `NO_PURGE` when the CDN keeps answers and nothing can purge them.
 */
export async function purgeSite(event: HamurEvent, tenant: string): Promise<string | undefined> {
  const state = cdnPurgeState()
  if (state !== "ready") return state === "none" ? undefined : NO_PURGE
  const log = useLogger(event).child({ name: "cms" })
  for (const step of [() => useStorage("data").setItem(`${KEY}${tenant}`, Date.now()), () => purge(tenant)])
    try {
      await step()
    } catch (error) {
      failed(log, tenant, error)
    }
  return undefined
}

/** The second purge of each site whose last change is old enough, until the time `until`. */
export async function purgeAgain({ until, log }: { until: number; log: CdnLog }): Promise<void> {
  const storage = useStorage("data")
  for (const key of await storage.getKeys(KEY)) {
    if (Date.now() >= until) return
    const tenant = key.slice(KEY.length)
    try {
      const at = await storage.getItem<number>(key)
      if (typeof at !== "number" || Date.now() - at < LOOKUP) continue
      await purge(tenant)
      if ((await storage.getItem<number>(key)) === at) await storage.removeItem(key)
    } catch (error) {
      failed(log, tenant, error)
    }
  }
}
