<script lang="ts">
  import { Form, useData } from "@hamur/adapter-svelte"
  import { actionStatus } from "#server"
  import SubmitButton from "../components/SubmitButton.svelte"

  const data = useData<{ saved: number }>()
</script>

<main>
  <h1>Status</h1>
  <p>Saved: {data.value.saved}</p>
  <Form action={actionStatus}>
    <input name="title" value="x" />
    <SubmitButton />
  </Form>
</main>
