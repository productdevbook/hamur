<script lang="ts">
  import { Form, useForm } from "@hamur/adapter-svelte"
  import { actionTodoforms } from "#server"

  const form = useForm(actionTodoforms)
</script>

<main>
  <h1>Todo forms</h1>
  {#each [1, 2, 3] as n (n)}
    <Form action={actionTodoforms} instance={n}>
      <input type="hidden" name="title" value={`todo ${n}`} />
      <button>Save {n}</button>
      <p>Row {n} pending: {form.for(n).pending}</p>
    </Form>
  {/each}
</main>
