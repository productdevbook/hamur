import { Link, read, useData } from "@hamur/adapter-react"
import { getMyBilling } from "#server"

export const reads = { billing: read(getMyBilling) }

export default function Home() {
  const { billing } = useData(reads)
  return (
    <main>
      <h1>polar</h1>
      <ul>
        <li>
          {billing.access.includes("pro") ? <Link to="/reports">Reports</Link> : <Link to="/pricing">Get Pro</Link>}
        </li>
        <li>
          {billing.access.includes("handbook") ? (
            <Link to="/handbook">Handbook</Link>
          ) : (
            <Link to="/pricing">Buy the handbook</Link>
          )}
        </li>
      </ul>
    </main>
  )
}
