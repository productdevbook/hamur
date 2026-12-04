import { clearError, useError } from "@hamur/adapter-solid"

export default function K61DashError() {
  const error = useError()
  return (
    <div>
      <h2>{`K61 dash boundary ${error()?.status}`}</h2>
      <button type="button" onClick={() => clearError()}>
        K61 retry
      </button>
    </div>
  )
}
