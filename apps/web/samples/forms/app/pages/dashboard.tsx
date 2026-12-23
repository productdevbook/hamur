import { Outlet, read, useData } from "@hamur/adapter-react"
import { getAccount } from "#server"

export const reads = { account: read(getAccount) }

export default function Dashboard() {
  const { account } = useData(reads)
  return (
    <section>
      <h1>Hello, {account.name}</h1>
      <Outlet />
    </section>
  )
}
