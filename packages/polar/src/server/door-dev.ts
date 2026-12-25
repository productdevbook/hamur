import { defineServer } from "hamur/server"
import { devtoolsStep } from "./devtools-step.ts"
import { keepWebhook } from "./heard.ts"
import { checkSecrets } from "./plugin.ts"
import { downloadStep } from "./download-step.ts"
import { invoiceStep } from "./invoice-step.ts"
import { returnStep } from "./return-step.ts"
import { createWebhookStep } from "./webhook-step.ts"

/** The door of `hamur dev` with the sandbox: the devtools read. */
export default defineServer({
  plugins: [checkSecrets],
  middleware: [
    { route: "/_hamur/polar/webhook", handler: createWebhookStep(keepWebhook) },
    { route: "/_hamur/polar/download/**", handler: downloadStep },
    { route: "/_hamur/polar/invoice/**", handler: invoiceStep },
    { route: "/_hamur/polar/return", handler: returnStep },
    { route: "/_hamur/devtools/api/polar/**", handler: devtoolsStep },
  ],
})
