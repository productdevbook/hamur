import { Form, useData } from "@hamur/adapter-html"
import { addRefreshed, addTodo, removeTodo } from "#server"

export default function Todos(): string {
  const { todos } = useData<{ todos: string[] }>()
  const forms = [
    Form({ action: addTodo }, '<input name="title"><button>Add</button>'),
    Form({ action: removeTodo }, '<input name="title"><button>Remove</button>'),
    Form({ action: addRefreshed }, '<input name="title"><button>Refresh</button>'),
  ]
  return `<main><ul>${todos.map((title) => `<li>${title}</li>`).join("")}</ul>${forms.join("")}</main>`
}
