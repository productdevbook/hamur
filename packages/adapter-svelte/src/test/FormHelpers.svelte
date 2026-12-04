<script lang="ts">
  import type { Handler } from "hamur/adapter"
  import { useForm } from "../index.ts"

  const { fn }: { fn: Handler<{ email: string }, void> } = $props()
  const form = useForm(fn)
</script>

<form>
  <input {...form.fields.email!.as("email")} />
  <i>{form.pending} {form.fields.email!.issues().length}</i>
</form>
