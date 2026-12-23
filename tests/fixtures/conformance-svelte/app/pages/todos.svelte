<script module lang="ts">
  import { loadTodos } from "#server"
  import { read } from "@hamur/adapter-svelte"

  export const reads = { todos: read(loadTodos) }
</script>

<script lang="ts">
  import { Form, useAction, useData, useForm } from "@hamur/adapter-svelte"
  import { createTodo, removeTodo } from "#server"

  const loaded = useData(reads)
  const data = {
    get value() {
      return loaded.value.todos
    },
  }
  const create = useAction(createTodo)
  const creating = useForm(createTodo)
  const remove = useAction(removeTodo)
  const error = $derived((create.failure?.data as { errors?: { title?: string } } | undefined)?.errors?.title)
</script>

<main>
  <h1>Todos</h1>
  <ul>
    {#each data.value.todos as todo (todo)}
      <li>
        <span>{todo}</span>
        <Form action={removeTodo}>
          <input type="hidden" name="title" value={todo} />
          <button>Remove {todo}</button>
        </Form>
      </li>
    {/each}
  </ul>
  <p>Todos: {data.value.todos.length}</p>
  <Form action={createTodo}>
    <input name="title" />
    <button>Add</button>
  </Form>
  {#if creating.pending}<p>Saving…</p>{/if}
  {#if error}<p>Error: {error}</p>{/if}
  {#if remove.state?.removed}<p>Removed: {remove.state.removed}</p>{/if}
</main>
