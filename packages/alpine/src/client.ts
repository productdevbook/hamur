/// <reference path="./env.d.ts" />
import { definePlugin } from "hamur/app"
import { entrypoint } from "#hamur/alpine/entrypoint"

/** The client app plugin the module adds; an app never imports it. */
export default definePlugin((app) => {
  app.hooks.hookOnce("app:mounted", async () => {
    const { default: Alpine } = await import("alpinejs")
    if (entrypoint) await (await entrypoint()).default(Alpine)
    Object.assign(window, { Alpine })
    Alpine.start()
  })
})
