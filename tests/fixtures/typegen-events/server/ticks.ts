import { createEventStream, defineHandler, type StandardSchemaV1 } from "hamur/server"

const tick: StandardSchemaV1<{ n: number; at: string }> = {
  "~standard": { version: 1, vendor: "fixture", validate: (value) => ({ value: value as { n: number; at: string } }) },
}

export const ticks = defineHandler({
  route: "/api/ticks",
  method: "GET",
  events: tick,
  handler: (_, { event }) =>
    createEventStream(event, async function* () {
      for (let n = 1; n <= 3; n++) yield { data: { n, at: new Date().toISOString() }, id: String(n) }
    }),
})
