import { defineHandler, getQuery, runTask } from "hamur/server"

export const echo = defineHandler({
  route: "/api/echo",
  method: "GET",
  raw: true,
  handler: (_, { event }) => runTask("echo", { a: Number(getQuery(event).a) }),
})

export const seed = defineHandler({
  route: "/api/seed",
  method: "GET",
  raw: true,
  handler: async () => ({
    runs: await Promise.all([runTask("db:seed"), runTask("db:seed"), runTask("db:seed", { count: 2 })]),
  }),
})
