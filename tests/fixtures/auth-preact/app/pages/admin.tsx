import { auth } from "@hamur/auth/route-middleware"

export const meta = { middleware: [auth] }

export default function Admin() {
  return (
    <main>
      <h1>Admin</h1>
    </main>
  )
}
