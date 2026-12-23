<script module lang="ts">
  import { loadUseaction } from "#server"
  import { read } from "@hamur/adapter-svelte"

  export const reads = { useaction: read(loadUseaction) }
</script>

<script lang="ts">
  import { Form, useAction, useData } from "@hamur/adapter-svelte"
  import { addTodo, getTime } from "#server"
  import FnPending from "../components/FnPending.svelte"

  const loaded = useData(reads)
  const data = {
    get value() {
      return loaded.value.useaction
    },
  }
  const add = useAction(addTodo)
  const time = useAction(getTime)
  const stamp = (value: unknown) => (value instanceof Date ? `Date ${value.toISOString()}` : "none")
  const addTwo = () => {
    void add.run("first")
    void add.run("second")
  }
</script>

<main>
  <h1>Use action</h1>
  <ul>
    {#each data.value.todos as todo, at (at)}
      <li>{todo}</li>
    {/each}
  </ul>
  <p>Todos: {data.value.todos.length}</p>
  <p>Pending: {add.pending}</p>
  <p>Last: {add.state ?? "none"}</p>
  <p>Time: {stamp(time.state)}</p>
  <button type="button" onclick={() => void time.run()}>Get time</button>
  <button type="button" onclick={() => void add.run("one")}>Add todo</button>
  <button type="button" onclick={addTwo}>Add two</button>
  <Form action={addTodo}>
    <input name="title" value="nojs" />
    <button>Add no JS</button>
    <FnPending />
  </Form>
</main>
