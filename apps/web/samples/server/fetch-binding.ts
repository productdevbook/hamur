import { createFetch } from "hamur/server"

// The other app's table, as its .hamur/types/fetch-routes.d.ts exports it:
// type ApiRoutes = import("../api/.hamur/types/fetch-routes").HamurAppRoutes
interface ApiRoutes {
  static: {
    "/api/users": {
      GET: { data: Array<{ id: number; name: string }>; input: unknown; key: "query"; events: unknown }
      POST: { data: { id: number }; input: { name: string }; key: "body"; events: unknown }
    }
  }
  dynamic: []
}

const api = createFetch<ApiRoutes>({ binding: "API" })

export async function addUser(name: string, token: string) {
  const users = await api("/api/users")
  const created = await api("/api/users", {
    method: "POST",
    body: { name },
    headers: { authorization: `Bearer ${token}` },
  })
  // @ts-expect-error the route's body is { name: string }
  await api("/api/users", { method: "POST", body: { name: 1 } })
  return { count: users.length, id: created.id }
}
