import { InjectionToken } from "@angular/core"
import type { AngularSetup } from "@hamur/adapter-angular"
import { definePlugin } from "hamur/app"

export const ADAPTER_HOOK = new InjectionToken<unknown>("adapter hook")

export default definePlugin((app) => {
  app.hooks.hook("app:adapter", (setup) => {
    app.state.set("adapterHook", "ran")
    ;(setup as AngularSetup).providers.push({ provide: ADAPTER_HOOK, useFactory: () => app.state.get("adapterHook") })
  })
})
