import { read, useData } from "@hamur/adapter-react"
import { listOrders } from "#server"

export const reads = { orders: read(listOrders) }

export default function Orders() {
  const { orders } = useData(reads)
  return (
    <ul>
      {orders.map((order) => (
        <li key={order.id}>
          Order {order.id}: {order.total}
        </li>
      ))}
    </ul>
  )
}
