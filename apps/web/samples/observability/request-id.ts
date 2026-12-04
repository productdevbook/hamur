import { defineHandler, getRequestId } from "hamur/server"

export const requestId = defineHandler({
  route: "/api/request-id",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    return { requestId: getRequestId(event) }
  },
})
