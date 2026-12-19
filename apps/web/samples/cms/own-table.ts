import { useDatabase } from "@hamur/db/server"
import { defineHandler, useSiteConfig } from "hamur/server"

export const listOrders = defineHandler({
  route: "/api/orders",
  method: "GET",
  handler: (_, { event }) => {
    const { tenant } = useSiteConfig(event)
    return useDatabase().sql<{ id: string; total: number }>`SELECT id, total FROM orders WHERE tenant_id = ${tenant}`
  },
})
