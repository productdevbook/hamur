<script lang="ts">
  import { Form, useAction } from "@hamur/adapter-svelte"
  import { k76Save } from "#server"

  const save = useAction(k76Save)
  const failure = $derived(save.failure as { status: number; data: { error: string } } | undefined)
</script>

<main>
  <h1>K76</h1>
  <p>Failure: {failure ? `${failure.status} ${failure.data.error}` : "none"}</p>
  <p>Result: {save.state ?? "none"}</p>
  <Form action={k76Save}>
    <input name="name" value="" />
    <button>Save</button>
  </Form>
</main>
