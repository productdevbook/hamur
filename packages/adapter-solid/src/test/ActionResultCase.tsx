import type { Handler } from "hamur/adapter"
import { useAction } from "../index.ts"

export default function ActionResultCase(props: { fn: Handler<string, string>; instance?: string }) {
  const action = useAction(props.fn, props.instance === undefined ? {} : { instance: props.instance })
  const failure = action.failure()
  return (
    <p>
      {JSON.stringify({
        state: action.state() ?? null,
        failure: failure ? { status: failure.status, data: failure.data } : null,
        error: action.error()?.message ?? null,
      })}
    </p>
  )
}
