import { clearError, useError } from "@hamur/adapter-solid"

export default function ErrorPage() {
  const error = useError()
  return (
    <main>
      <h1>
        {error()?.status} {error()?.message}
      </h1>
      <button type="button" onClick={() => clearError({ redirect: "/" })}>
        Back home
      </button>
    </main>
  )
}
