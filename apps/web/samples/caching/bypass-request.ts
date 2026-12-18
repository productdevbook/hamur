import { bypassCache, definePlugin, type HamurEvent } from "hamur/server"

declare function previewAllowed(event: HamurEvent): Promise<boolean>

export const preview = definePlugin(({ hooks }) => {
  hooks.hook("request", async (event) => {
    if (await previewAllowed(event)) bypassCache(event)
  })
})
