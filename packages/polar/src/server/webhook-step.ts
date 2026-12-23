/// <reference path="../env.d.ts" />
import { accessToken, server, webhookSecret } from "#hamur/polar/config"
import { useDatabase } from "@hamur/db/server"
import { defineMiddleware } from "hamur/server"
import { DiagnosticError } from "hamur/server/internal"
import { readState } from "./read-state.ts"
import { secretValue } from "./secrets.ts"
import { createWebhook } from "./webhook.ts"
import { HAMUR_E7201 } from "../diagnostics/HAMUR_E7201.ts"

const answer = createWebhook({
  server,
  secret() {
    if (!webhookSecret)
      throw new DiagnosticError(HAMUR_E7201, {
        subject: "polar.webhookSecret",
        expected: 'env("NAME")',
        shown: "undefined",
      })
    return String(secretValue("webhookSecret", webhookSecret))
  },
  database: () => useDatabase(),
  read: (id) => readState({ server, accessToken }, id),
  now: () => Date.now(),
})

/** The address Polar sends its webhooks to. It runs before the app's own steps, whose guards would turn Polar away. */
export const webhookStep = defineMiddleware(({ event, next }) =>
  event.request.method === "POST" ? answer(event) : next(),
)
