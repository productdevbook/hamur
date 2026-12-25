import { getDownloads } from "@hamur/polar/server"
import { defineHandler } from "hamur/server"

export const downloads = defineHandler({
  method: "GET",
  handler: (_, { event }) => getDownloads(event),
})
