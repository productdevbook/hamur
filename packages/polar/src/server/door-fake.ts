import { defineServer } from "hamur/server"
import { fakeStep } from "./fake-step.ts"
import { downloadStep } from "./download-step.ts"
import { invoiceStep } from "./invoice-step.ts"
import { returnStep } from "./return-step.ts"
import { createWebhookStep } from "./webhook-step.ts"

/** The door of a test build, where the fake answers for Polar. */
export default defineServer({
  middleware: [
    { route: "/_hamur/polar/webhook", handler: createWebhookStep() },
    { route: "/_hamur/polar/download/**", handler: downloadStep },
    { route: "/_hamur/polar/invoice/**", handler: invoiceStep },
    { route: "/_hamur/polar/return", handler: returnStep },
    { route: "/_hamur/polar/fake/**", handler: fakeStep },
  ],
})
