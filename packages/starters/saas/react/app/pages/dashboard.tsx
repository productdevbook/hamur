import { useData, useHead } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import { auth } from "@hamur/auth/route-middleware"

export const meta = { middleware: [auth] } satisfies PageMeta

export default function Dashboard() {
  const account = useData<{ name: string; email: string; plan: string }>()
  useHead({ title: "Dashboard" })
  return (
    <main>
      <h1>Dashboard</h1>
      <p>
        Signed in as {account.name} ({account.email}), on the {account.plan} plan.
      </p>
    </main>
  )
}
