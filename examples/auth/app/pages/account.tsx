import { useUserSession } from "@hamur/auth/react"
import type { PageMeta } from "hamur/app"
import { auth } from "@hamur/auth/route-middleware"

export const meta = { middleware: [auth] } satisfies PageMeta

export default function Account() {
  const { user } = useUserSession()
  return (
    <main>
      <h1>Account</h1>
      <p>Signed in as {user?.name}</p>
    </main>
  )
}
