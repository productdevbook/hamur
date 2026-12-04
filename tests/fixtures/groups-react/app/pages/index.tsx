import { Link } from "@hamur/adapter-react"

export default function Home() {
  return (
    <main>
      <h1>Home</h1>
      <p>
        <Link to="/settings">Settings</Link>
      </p>
      <p>
        <Link to="/profile">Profile</Link>
      </p>
      <p>
        <Link to="/admin/print">Print</Link>
      </p>
      <p>
        <Link to="/admin/stats">Stats</Link>
      </p>
    </main>
  )
}
