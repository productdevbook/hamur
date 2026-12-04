import { clearError, useError } from "@hamur/adapter-react"

export default function DashError() {
  const error = useError()
  return (
    <section>
      <h2>{`Dash failed: ${error?.status}`}</h2>
      <button type="button" onClick={() => void clearError()}>
        Try again
      </button>
    </section>
  )
}
