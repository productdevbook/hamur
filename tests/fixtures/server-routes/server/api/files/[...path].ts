import { defineHandler } from "hamur/server"

export const apiFilesPath = defineHandler({
  route: "/api/files/**:path",
  method: "*",
  raw: true,
  handler(_, { event }) {
    return { path: event.params.path }
  },
})
