/// <reference path="../env.d.ts" />
import { polar } from "#hamur/polar/access"
import { useDatabase } from "@hamur/db/server"
import { defineMiddleware } from "hamur/server"
import { createDevtools } from "./devtools.ts"
import { heardWebhooks } from "./heard.ts"

const answer = createDevtools({ server: polar.server, database: () => useDatabase(), heard: heardWebhooks })

/** What the Polar tab asks for, before the app's own steps, whose guards would turn it away. */
export const devtoolsStep = defineMiddleware(({ event }) => answer(event.request))
