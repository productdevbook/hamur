import { read, useData } from "@hamur/adapter-react"
import { listOrders } from "#server"
import { reads as parent } from "../dashboard.tsx"

export const reads = { orders: read(listOrders) }

export default function Summary() {
  const { account } = useData(parent)
  const { orders } = useData(reads)
  return (
    <p>
      {account.name} has {orders.length} orders
    </p>
  )
}
