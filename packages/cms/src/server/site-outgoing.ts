/// <reference path="../env.d.ts" />
import { connection, rebuildHook } from "#hamur/cms/publish"
import { loadNotify } from "#hamur/cms/webhooks"
import { useDatabase } from "@hamur/db/server"
import { useLogger, useStorage } from "hamur/server"
import { readSecret } from "hamur/server/internal"
import { createRebuild } from "./rebuild.ts"
import { createWebhooks } from "./webhooks.ts"

/** Unset without `@hamur/notifications`. */
export const webhooks = loadNotify
  ? createWebhooks({
      database: () => useDatabase(connection),
      notify: async (...args) => (await loadNotify!()).notify(...args),
      log: () => useLogger().child({ name: "cms" }),
    })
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
