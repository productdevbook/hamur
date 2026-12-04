import { ServerIsland } from "@hamur/adapter-react"

export default function Offer() {
  return (
    <main>
      <h1>Offer</h1>
      <ServerIsland name="User" fallback={<p id="user-fallback">Loading the user</p>} />
    </main>
  )
}
