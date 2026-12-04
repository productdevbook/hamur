import { Navigate } from "@hamur/adapter-preact"

export default function NavigatePage() {
  return (
    <main>
      <h1>Navigate</h1>
      <Navigate to="/about" />
    </main>
  )
}
