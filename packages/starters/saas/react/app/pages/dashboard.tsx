import { useAsyncData, useHead } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import { dashboard } from "#server"
import { auth } from "@hamur/auth/route-middleware"

export const meta = { middleware: [auth] } satisfies PageMeta

export default function Dashboard() {
  const { data: account, error } = useAsyncData(dashboard)
  useHead({ title: "Dashboard" })
  if (error) throw error
  if (!account) return null
  return (
    <main>
      <h1>Dashboard</h1>
      <p>
        Signed in as {account.name} ({account.email}), on the {account.plan} plan.
      </p>
    </main>
  )
}
