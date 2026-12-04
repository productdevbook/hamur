import signIn from "../middleware/sign-in.ts"

export const meta = { middleware: [signIn] }

export default function Admin() {
  return (
    <main>
      <h1>Admin</h1>
    </main>
  )
}
