import { defineServer } from "hamur/server"
import { checkSecrets } from "./plugin.ts"
import { returnStep } from "./return-step.ts"
import { createWebhookStep } from "./webhook-step.ts"

export default defineServer({
  plugins: [checkSecrets],
  middleware: [
    { route: "/_hamur/polar/webhook", handler: createWebhookStep() },
    { route: "/_hamur/polar/return", handler: returnStep },
  ],
})
