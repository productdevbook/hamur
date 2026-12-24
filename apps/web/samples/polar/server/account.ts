import { changePlan, getBilling, openPortal } from "@hamur/polar/server"
import { defineHandler } from "hamur/server"

export const getMyBilling = defineHandler({
  route: "/api/billing",
  method: "GET",
  handler: (_, { event }) => getBilling(event),
})

export const manage = defineHandler({ method: "POST", handler: (_, { event }) => openPortal(event) })

// Undo a switch scheduled for the next period while keeping any add-on.
export const keepMonthly = defineHandler({
  method: "POST",
  handler: (_, { event }) => changePlan(event, "pro-monthly", { from: "pro-monthly" }),
})
