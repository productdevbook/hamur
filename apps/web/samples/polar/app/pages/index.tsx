import { Link, read, useData } from "@hamur/adapter-react"
import { getMyBilling } from "#server"

export const reads = { billing: read(getMyBilling) }

export default function Home() {
  const { billing } = useData(reads)
  return (
    <main>
      <h1>Acme</h1>
      {billing.access.includes("pro") ? <Link to="/reports">Reports</Link> : <Link to="/pricing">Get Pro</Link>}
    </main>
  )
}
