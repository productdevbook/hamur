/// <reference path="../env.d.ts" />
import { definePlugin } from "hamur/app"
import { useDraftMode } from "hamur/server"

/**
 * Gives a page in the frame of the live preview its script. Only a draft request gets it, which no cache keeps, and a page opened
 * outside a frame does without; a browser that sends no `Sec-Fetch-Dest` gets it in both, where the script finds no admin around it.
 */
export default definePlugin(async (app) => {
  const { event } = app
  if (!event || !useDraftMode(event).enabled) return
  if ((event.request.headers.get("sec-fetch-dest") ?? "iframe") !== "iframe") return
  const { admin } = await import("#hamur/cms/admin")
  if (admin.assets.live) app.head.push({ script: [{ type: "module", src: admin.assets.live }] }, { server: true })
})
