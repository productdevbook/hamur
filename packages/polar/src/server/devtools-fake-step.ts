import { useDatabase } from "@hamur/db/server"
import { defineMiddleware } from "hamur/server"
import { fake } from "../fake/runtime.ts"
import { createDevtools } from "./devtools.ts"
import { heardWebhooks } from "./heard.ts"

const answer = createDevtools({
  server: "fake",
  database: () => useDatabase(),
  heard: heardWebhooks,
  fake: fake.tab,
})

/** What the Polar tab asks for, before the app's own steps, whose guards would turn it away. */
export const devtoolsFakeStep = defineMiddleware(({ event }) => answer(event.request))
