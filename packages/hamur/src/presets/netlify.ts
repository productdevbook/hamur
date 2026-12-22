import type { CdnPurgeConfig } from "../config/types.ts"
import { setCdnPurge, type CdnPurge } from "../server/cache.ts"
import { runScheduled } from "../server/task.ts"
import { servesTenants } from "../server/tenant-source.ts"
import { requireNode } from "../shared/runtimes.ts"
import type { AppHandler, EntryOptions } from "./bun.ts"
import { postPurge, purgeSecret } from "./cdn-purge.ts"

interface NetlifyContext {
  waitUntil?(promise: Promise<unknown>): void
  ip?: string
}

const MINUTE = 60_000

const platformEnv = (): Record<string, string | undefined> => globalThis.process?.env ?? {}

/** Whether `netlifyPurge` has a site and a token. */
export function netlifyPurgeReady(options: CdnPurgeConfig["netlify"] = {}): boolean {
  const { SITE_ID, NETLIFY_PURGE_API_TOKEN } = platformEnv()
  return Boolean((options.siteId ?? SITE_ID) && (options.token ?? NETLIFY_PURGE_API_TOKEN))
}

/** The site's purge by tag in one call; without `siteId` or `token` the function's own `SITE_ID` and `NETLIFY_PURGE_API_TOKEN`, and nothing is sent when either is missing. */
export function netlifyPurge(options: CdnPurgeConfig["netlify"] = {}): CdnPurge {
  return async (tags, _mode, fail) => {
    if (!netlifyPurgeReady(options)) return false
    const { SITE_ID, NETLIFY_PURGE_API_TOKEN } = platformEnv()
    const siteId = options.siteId ?? SITE_ID!
    const token =
      options.token === undefined
        ? NETLIFY_PURGE_API_TOKEN!
        : purgeSecret(options.token, "server.cdnPurge.netlify.token")
    await postPurge(
      "Netlify",
      "https://api.netlify.com/api/v1/purge",
      token,
      tags,
      tags.length,
      (batch) => ({ site_id: siteId, cache_tags: batch }),
      fail,
    )
  }
}

/** The netlify preset entry: a Functions v2 handler `(request, context) => Response`, with `fetch` for prerender and imports. `context.ip` is the client address. `scheduled(n)` runs the tasks of the `n`th `scheduledTasks` expression once and returns when the work they gave `ctx.waitUntil` has settled and the log is flushed; the `hamur-cron-<n>.mjs` functions call it. */
export default function serve(
  handler: AppHandler,
  options: Pick<EntryOptions, "scheduledTasks"> & { cdnPurge?: CdnPurgeConfig["netlify"] } = {},
) {
  requireNode()
  setCdnPurge(netlifyPurge(options.cdnPurge), () => {
    if (netlifyPurgeReady(options.cdnPurge)) return "ready"
    return servesTenants() ? "none" : "no-credentials"
  })
  const fetch = (request: Request, context?: NetlifyContext) =>
    handler.fetch(request, {
      waitUntil: context?.waitUntil ? (promise) => context.waitUntil!(promise) : undefined,
      address: context?.ip,
    })
  const scheduled = async (index: number): Promise<void> => {
    const entry = options.scheduledTasks?.[index]
    if (!entry) throw new Error(`scheduledTasks has no expression number ${index}`)
    const later: Promise<unknown>[] = []
    await runScheduled(entry.cron, entry.tasks, Math.floor(Date.now() / MINUTE) * MINUTE, (promise) =>
      later.push(promise),
    )
    for (let settled = 0; settled < later.length; settled = later.length) await Promise.allSettled(later.slice(settled))
    await handler.flush?.()
  }
  return Object.assign(fetch, { fetch, scheduled })
}
