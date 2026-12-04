import type { Handler } from "hamur/adapter"
import { useAction, useForm, useOptimistic } from "../index.ts"

export default function HandlerForm(props: { fn: Handler<{ email: string }, string>; run?: boolean }) {
  const form = useForm(props.fn)
  const action = useAction(props.fn, { instance: 7 })
  if (props.run) void action.run({ email: "a" })
  const shown = useOptimistic(["row"], (current, pending) => [...current, ...pending.map(() => "saving")])
  return (
    <form>
      <input {...form.fields.email.as("email")} />
      <i>{`${form.pending()} ${form.for(7).pending()} ${form.fields.email.issues().length} ${shown().length}`}</i>
    </form>
  )
}
