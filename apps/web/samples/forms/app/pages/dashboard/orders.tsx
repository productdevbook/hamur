import { useData } from "@hamur/adapter-react"

export default function Orders() {
  const { orders } = useData<{ orders: Array<{ id: number; total: number }> }>()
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
