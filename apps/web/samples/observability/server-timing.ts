import { defineHandler, setServerTiming } from "hamur/server"

async function queryUsers(): Promise<string[]> {
  return ["ada"]
}

export const listUsers = defineHandler({
  route: "/api/users",
  method: "GET",
  raw: true,
  async handler(_, { event }) {
    const start = performance.now()
    const users = await queryUsers()
    setServerTiming(event, "db", performance.now() - start, "users")
    return { users }
  },
})
