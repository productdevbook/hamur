import { defineHandler, getPrincipal } from "hamur/server"

export const who = defineHandler({
  route: "/api/who",
  method: "GET",
  handler: async (_input, { event }) => ({ principal: await getPrincipal(event) }),
})
