<script module lang="ts">
  import { loadStatus } from "#server"
  import { read } from "@hamur/adapter-svelte"

  export const reads = { status: read(loadStatus) }
</script>

<script lang="ts">
  import { Form, useData } from "@hamur/adapter-svelte"
  import { actionStatus } from "#server"
  import SubmitButton from "../components/SubmitButton.svelte"

  const loaded = useData(reads)
  const data = {
    get value() {
      return loaded.value.status
    },
  }
</script>

<main>
  <h1>Status</h1>
  <p>Saved: {data.value.saved}</p>
  <Form action={actionStatus}>
    <input name="title" value="x" />
    <SubmitButton />
  </Form>
</main>
