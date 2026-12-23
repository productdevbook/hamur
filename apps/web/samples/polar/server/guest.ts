import { startCheckout } from "@hamur/polar/server"
import { defineHandler } from "hamur/server"

export const buyAsGuest = defineHandler({
  method: "POST",
  handler: (_, { event }) => startCheckout(event, "handbook", { guest: true, to: "/thanks" }),
})
