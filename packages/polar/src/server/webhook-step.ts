/// <reference path="../env.d.ts" />
import { polar, webhookSecret } from "#hamur/polar/access"
import { useDatabase } from "@hamur/db/server"
import { defineMiddleware } from "hamur/server"
import { readState } from "./read-state.ts"
import { events, orders, products, seats } from "./runtime.ts"
import { createWebhook, type WebhookOptions } from "./webhook.ts"

/** The address Polar sends its webhooks to. It runs before the app's own steps, whose guards would turn Polar away. */
export function createWebhookStep(heard?: WebhookOptions["heard"]) {
  const answer = createWebhook({
    server: polar.server,
    seats,
    secret: webhookSecret,
    database: () => useDatabase(),
    read: (id) => readState(polar, id, undefined, seats),
    store: events.store,
    products,
    orders,
    now: () => Date.now(),
    ...(heard ? { heard } : {}),
  })
  return defineMiddleware(({ event, next }) => (event.request.method === "POST" ? answer(event) : next()))
}
