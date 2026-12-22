<script module lang="ts">
  import { listTodos } from "#server"
  import { read } from "@hamur/adapter-svelte"

  export const reads = { todos: read(listTodos) }
</script>

<script lang="ts">
  import { Form, useAction, useData } from "@hamur/adapter-svelte"
  import { addTodo, clearTodos } from "#server"

  const data = useData(reads)
  const add = useAction(addTodo)
  const failure = $derived(add.failure?.data.title)
</script>

<main>
  <h1>Database</h1>
  <ul>
    {#each data.value.todos as todo (todo.id)}
      <li>{todo.title}</li>
    {/each}
  </ul>
  <Form action={addTodo}>
    <input name="title" />
    <button>Add todo</button>
  </Form>
  <Form action={clearTodos}>
    <button>Clear todos</button>
  </Form>
  {#if failure}<p>{failure}</p>{/if}
</main>
