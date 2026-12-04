import { clearError, useError } from "@hamur/adapter-react"

export default function ErrorPage() {
  const error = useError()
  return (
    <main>
      <h1>{error?.status}</h1>
      <p>{error?.message}</p>
      <button type="button" onClick={() => void clearError({ redirect: "/" })}>
        Back home
      </button>
    </main>
  )
}
