import { useData } from "@hamur/adapter-react"

export default function Summary() {
  const { summary } = useData<{ summary: { account: { name: string }; orders: unknown[] } }>()
  return (
    <p>
      {summary.account.name} has {summary.orders.length} orders
    </p>
  )
}
