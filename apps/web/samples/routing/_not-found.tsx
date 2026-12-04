import { Link, useError } from "@hamur/adapter-react"

export default function PageNotFound() {
  const error = useError()
  return (
    <main>
      <h1>{error?.message ?? "Not found"}</h1>
      <Link to="/">Back home</Link>
    </main>
  )
}
