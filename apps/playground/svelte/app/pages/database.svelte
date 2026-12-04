<script lang="ts">
  import { Form, useAction, useData } from "@hamur/adapter-svelte"
  import { addTodo, clearTodos } from "#server"

  const data = useData<{ todos: Array<{ id: number; title: string }> }>()
  const add = useAction(addTodo)
  const failure = $derived((add.failure?.data as { title?: string } | undefined)?.title)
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
