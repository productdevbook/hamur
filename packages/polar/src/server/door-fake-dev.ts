import { defineServer } from "hamur/server"
import { devtoolsFakeStep } from "./devtools-fake-step.ts"
import { fakeStep } from "./fake-step.ts"
import { keepWebhook } from "./heard.ts"
import { downloadStep } from "./download-step.ts"
import { invoiceStep } from "./invoice-step.ts"
import { returnStep } from "./return-step.ts"
import { createWebhookStep } from "./webhook-step.ts"

/** The door of `hamur dev` while the fake answers for Polar: the devtools read and act. */
export default defineServer({
  middleware: [
    { route: "/_hamur/polar/webhook", handler: createWebhookStep(keepWebhook) },
    { route: "/_hamur/polar/download/**", handler: downloadStep },
    { route: "/_hamur/polar/invoice/**", handler: invoiceStep },
    { route: "/_hamur/polar/return", handler: returnStep },
    { route: "/_hamur/polar/fake/**", handler: fakeStep },
    { route: "/_hamur/devtools/api/polar/**", handler: devtoolsFakeStep },
  ],
})
