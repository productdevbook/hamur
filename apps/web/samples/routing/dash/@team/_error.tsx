import { clearError, useError } from "@hamur/adapter-react"

export default function TeamError() {
  const error = useError()
  return (
    <div>
      <p>{`The team did not load: ${error?.message}`}</p>
      <button type="button" onClick={() => void clearError()}>
        Try again
      </button>
    </div>
  )
}
