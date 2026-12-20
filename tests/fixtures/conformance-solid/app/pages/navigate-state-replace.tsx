import { Navigate } from "@hamur/adapter-solid"

export default function NavigateStatePage() {
  return (
    <main>
      <h1>Navigate state replace</h1>
      <Navigate to="/navigate-state-target" replace state={{ from: "old" }} />
    </main>
  )
}
