import type { Load } from "hamur/app"
import { listOrders } from "#server"

export const load = (async ({ parent }) => {
  const { account } = await parent<{ account: { name: string } }>()
  return { orders: await listOrders({ owner: account.name }) }
}) satisfies Load
