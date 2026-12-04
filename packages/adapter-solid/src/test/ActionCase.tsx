import type { Handler } from "hamur/adapter"
import { useAction } from "../index.ts"

export const probe: { action?: ReturnType<typeof useAction<string, string>> } = {}

export default function ActionCase(props: { fn: Handler<string, string>; refresh?: boolean }) {
  const action = useAction(props.fn, {
    initial: "none",
    ...(props.refresh === undefined ? {} : { refresh: props.refresh }),
  })
  probe.action = action
  return <p>{`${action.state()} ${action.pending()} ${String(action.error())}`}</p>
}
