<script lang="ts">
  import type { Handler } from "hamur/adapter"
  import { useAction, useForm, useOptimistic } from "../index.ts"

  const { fn, run = false }: { fn: Handler<{ email: string }, string>; run?: boolean } = $props()
  const form = useForm(fn)
  const action = useAction(fn, { instance: 7 })
  if (run) void action.run({ email: "a" })
  const shown = useOptimistic(["row"], (current, pending) => [...current, ...pending.map(() => "saving")])
</script>

<form>
  <input {...form.fields.email.as("email")} />
  <i>{form.pending} {form.for(7).pending} {form.fields.email.issues().length} {shown.value.length}</i>
</form>
