import { Navigate } from "@hamur/adapter-solid"

export default function NavigateStatePage() {
  return (
    <main>
      <h1>Navigate state</h1>
      <Navigate to="/navigate-state-target" state={{ from: "old" }} />
    </main>
  )
}
