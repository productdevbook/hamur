import { clearError, useError } from "@hamur/adapter-solid"

export default function BrokenError() {
  const error = useError()
  return (
    <main>
      <h1>{`Route boundary ${error()?.status}`}</h1>
      <p>{error()?.message}</p>
      <button type="button" onClick={() => clearError({ redirect: "/" })}>
        Leave
      </button>
    </main>
  )
}
