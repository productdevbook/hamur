/// <reference path="../env.d.ts" />
import { rebuildHook } from "#hamur/cms/publish"
import { tellsReviews } from "#hamur/cms/reviews"
import { loadNotify } from "#hamur/cms/webhooks"
import { useLogger, useStorage } from "hamur/server"
import { readSecret } from "hamur/server/internal"
import { createRebuild } from "./rebuild.ts"
import { REVIEW_NOTIFICATION, type TellReview } from "./review-notice.ts"
import { siteDatabases } from "./site-databases.ts"
import { createWebhooks } from "./webhooks.ts"

/** Unset without `@hamur/notifications`. */
export const webhooks = loadNotify
  ? createWebhooks({
      database: (tenant) => (tenant === undefined ? siteDatabases.of() : siteDatabases.get(tenant)),
      notify: async (...args) => (await loadNotify!()).notify(...args),
      log: () => useLogger().child({ name: "cms" }),
    })
  : undefined

/** Unset in an app without the notification `cms:review`. */
export const tellReview: TellReview | undefined =
  loadNotify && tellsReviews
    ? async (to, notice, options) => (await loadNotify!()).notify(to, REVIEW_NOTIFICATION, notice, options)
    : undefined

/** Set on the admin deployment of a static site that has `cms.rebuildHook`. */
export const rebuild =
  rebuildHook === undefined
    ? undefined
    : createRebuild({
        url: () => readSecret(rebuildHook, "cms.rebuildHook"),
        storage: () => useStorage("data"),
        log: () => useLogger().child({ name: "cms" }),
      })
