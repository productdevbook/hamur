import type { Handler } from "hamur/adapter"
import { useForm } from "../index.ts"

export default function FormHelpers(props: { fn: Handler<{ email: string }, void> }) {
  const form = useForm(props.fn)
  return (
    <form>
      <input {...form.fields.email!.as("email")} />
      <i>{`${form.pending()} ${form.fields.email!.issues().length}`}</i>
    </form>
  )
}
