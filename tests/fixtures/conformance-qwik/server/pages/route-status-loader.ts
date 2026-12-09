import { defineHandler, setResponseStatus } from "hamur/server"

export const loadRouteStatusLoader = defineHandler({
  method: "GET",
  handler(_input: void, { event }) {
    setResponseStatus(event, 203)
    return { ok: true }
  },
})
