import { definePlugin } from "hamur/app"
import { consentOf } from "./consent.ts"
import { devHook } from "./devtools.ts"
import { scriptOf, type RecordedScript } from "./registry.ts"
import { markMounted } from "./script.ts"
import { fromSpec } from "./triggers.ts"

/** The client app plugin; it marks the app mounted, and starts the scripts an html server render recorded (the html `Script` enhancer), a helper's trigger rebuilt once the document is mounted and a consent trigger bound to the app's consent object. */
export default definePlugin((app) => {
  devHook()?.attach(app)
  app.hooks.hookOnce("app:mounted", () => markMounted(app))
  const recorded = app.modulePayload.scripts as Record<string, RecordedScript> | undefined
  for (const { input, trigger } of Object.values(recorded ?? {})) {
    if (typeof trigger === "string") {
      scriptOf(app, input, { trigger }).instance.start(trigger)
      continue
    }
    if (trigger.kind === "consent") {
      const consent = consentOf(app)
      const gate = trigger.category === undefined ? consent : consent.for(trigger.category)
      scriptOf(app, input, { trigger: gate }).instance.start(gate)
      continue
    }
    const handle = fromSpec(trigger)
    scriptOf(app, input, { trigger: handle.promise }).instance.start(handle.promise)
    app.hooks.hookOnce("app:mounted", () => {
      handle.arm()
    })
  }
})
