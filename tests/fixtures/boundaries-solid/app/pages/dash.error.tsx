import { clearError, useError } from "@hamur/adapter-solid"

export default function DashError() {
  const error = useError()
  return (
    <div>
      <h2>{`Dash boundary ${error()?.status}`}</h2>
      <button type="button" onClick={() => clearError()}>
        Retry
      </button>
    </div>
  )
}
