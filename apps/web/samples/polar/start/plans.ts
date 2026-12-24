import { cancelPlan, getSubscriptions, pausePlan, resumePlan } from "@hamur/polar/server"
import { defineHandler } from "hamur/server"

export const plans = defineHandler({
  method: "GET",
  handler: (_, { event }) => getSubscriptions(event),
})

export const end = defineHandler({
  method: "POST",
  handler: (_, { event }) => cancelPlan(event, "pro-monthly"),
})

export const pause = defineHandler({
  method: "POST",
  handler: (_, { event }) => pausePlan(event, "pro-monthly"),
})

export const keep = defineHandler({
  method: "POST",
  handler: (_, { event }) => resumePlan(event, "pro-monthly"),
})

// Only the button that confirms today's price calls this handler.
export const restart = defineHandler({
  method: "POST",
  handler: (_, { event }) => resumePlan(event, "pro-monthly", { charge: true }),
})
