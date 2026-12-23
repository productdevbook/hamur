import { defineServer } from "hamur/server"
import { fakeStep } from "./fake-step.ts"
import { returnStep } from "./return-step.ts"
import { webhookStep } from "./webhook-step.ts"

/** The door of `hamur dev` and of a test build while the fake answers for Polar. */
export default defineServer({
  middleware: [
    { route: "/_hamur/polar/webhook", handler: webhookStep },
    { route: "/_hamur/polar/return", handler: returnStep },
    { route: "/_hamur/polar/fake/**", handler: fakeStep },
  ],
})
