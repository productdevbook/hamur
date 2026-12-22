import { Form, read, useData } from "@hamur/adapter-preact"
import { addTask, listTasks } from "#server"

export const meta = { layout: false }

export const reads = { tasks: read(listTasks, { list: "all" }) }

export default function Tasks() {
  const { tasks } = useData(reads)
  return (
    <main>
      <h1>Tasks</h1>
      <p>{`List: ${tasks.join(", ")}`}</p>
      <Form action={addTask}>
        <input type="hidden" name="text" value="added" />
        <button>Save</button>
      </Form>
    </main>
  )
}
