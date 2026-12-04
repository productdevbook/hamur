<script lang="ts">
  import { Form } from "../index.ts"

  let { form }: { form: Record<string, unknown> } = $props()
</script>

<Form {...form}><input name="title" /></Form>
