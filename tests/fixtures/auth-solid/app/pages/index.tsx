import { useUserSession } from "@hamur/auth/solid"
import { Link } from "@hamur/adapter-solid"

export default function Home() {
  const { loggedIn, user, clear } = useUserSession()
  return (
    <main>
      <h1>Home</h1>
      <p>{loggedIn() ? `Welcome ${user()?.name}` : "Logged out"}</p>
      <button type="button" onClick={() => void clear()}>
        Log out
      </button>
      <Link to="/admin">Admin</Link>
    </main>
  )
}
