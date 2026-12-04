import { clearError, useError } from "@hamur/adapter-preact"

export default function ErrorPage() {
  const error = useError()
  return (
    <main>
      <h1>
        {error?.status} {error?.message}
      </h1>
      <button type="button" onClick={() => clearError({ redirect: "/" })}>
        Back home
      </button>
    </main>
  )
}
