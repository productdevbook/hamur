import { defineHandler } from "hamur/server"
import type { HamurEvent } from "hamur/server"

function describe(event: HamurEvent): string {
  return `${event.method} ${event.url.pathname} on ${event.runtime.name}`
}

export const getUser = defineHandler({
  route: "/api/users/:id",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    event.waitUntil(Promise.resolve(console.log(describe(event))))
    event.response.headers.set("x-handled", "yes")
    return { id: event.params.id, user: event.context.user }
  },
})
