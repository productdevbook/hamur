import { component$ } from "@qwik.dev/core"
import { Form, read, useData } from "@hamur/adapter-qwik"
import { addTask, listTasks } from "#server"

export const meta = { layout: false }

export const reads = { tasks: read(listTasks, { list: "all" }) }

export default component$(() => {
  const data = useData(reads)
  return (
    <main>
      <h1>Tasks</h1>
      <p>{`List: ${data.value.tasks.join(", ")}`}</p>
      <Form action={addTask}>
        <input type="hidden" name="text" value="added" />
        <button>Save</button>
      </Form>
    </main>
  )
})
