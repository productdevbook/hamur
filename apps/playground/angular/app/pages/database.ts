import { Component } from "@angular/core"
import { Form, injectAction, injectData } from "@hamur/adapter-angular"
import { addTodo, clearTodos } from "#server"

@Component({
  imports: [Form],
  template: `<main>
    <h1>Database</h1>
    <ul>
      @for (todo of data().todos; track todo.id) {
        <li>{{ todo.title }}</li>
      }
    </ul>
    <form [hamurForm]="addTodo">
      <input name="title" />
      <button>Add todo</button>
    </form>
    <form [hamurForm]="clearTodos">
      <button>Clear todos</button>
    </form>
    @if (failure(); as title) {
      <p>{{ title }}</p>
    }
  </main>`,
})
export default class Database {
  readonly addTodo = addTodo
  readonly clearTodos = clearTodos
  readonly data = injectData<{ todos: Array<{ id: number; title: string }> }>()
  readonly add = injectAction(addTodo)

  failure(): string | undefined {
    return (this.add.failure()?.data as { title?: string } | undefined)?.title
  }
}
