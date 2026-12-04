import auth from "../middleware/auth.ts"

export const meta = { middleware: [auth] }

export default function Admin() {
  return (
    <main>
      <h1>Admin</h1>
    </main>
  )
}
