import { Form, useForm } from "@hamur/adapter-html"
import { actionTodoforms } from "#server"

export default function TodoFormsPage(): string {
  const form = useForm(actionTodoforms)
  const rows = [1, 2, 3]
    .map((n) =>
      Form(
        { action: actionTodoforms, instance: n },
        `<input type="hidden" name="title" value="todo ${n}"><button>Save ${n}</button><p>Row ${n} pending: ${form.for(n).pending}</p>`,
      ),
    )
    .join("")
  return `<main><h1>Todo forms</h1>${rows}</main>`
}
