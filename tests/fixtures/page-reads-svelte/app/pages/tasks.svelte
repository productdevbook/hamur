<script module lang="ts">
  import { read } from "@hamur/adapter-svelte"
  import { listTasks } from "#server"

  export const meta = { layout: false }

  export const reads = { tasks: read(listTasks, { list: "all" }) }
</script>

<script lang="ts">
  import { Form, useData } from "@hamur/adapter-svelte"
  import { addTask } from "#server"

  const data = useData(reads)
</script>

<main>
  <h1>Tasks</h1>
  <p>List: {data.value.tasks.join(", ")}</p>
  <Form action={addTask}>
    <input type="hidden" name="text" value="added" />
    <button>Save</button>
  </Form>
</main>
