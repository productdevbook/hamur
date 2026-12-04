import { Form, useAction } from "@hamur/adapter-react"
import { addTodoState } from "#server"

export default function ActionStatePage() {
  const { state: list = [], pending } = useAction(addTodoState)
  return (
    <main>
      <h1>Action state</h1>
      <ul>
        {list.map((todo, at) => (
          <li key={at}>{todo}</li>
        ))}
      </ul>
      <p>{`Count: ${list.length}`}</p>
      <p>{`Pending: ${pending}`}</p>
      <Form action={addTodoState}>
        <input name="title" defaultValue="from state" />
        <button>Add state</button>
      </Form>
    </main>
  )
}
