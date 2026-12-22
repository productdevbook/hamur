import { Component } from "@angular/core"
import { Form, injectAction, injectData, read } from "@hamur/adapter-angular"
import { addTodo, clearTodos, listTodos } from "#server"

export const reads = { todos: read(listTodos) }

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
  readonly data = injectData(reads)
  readonly add = injectAction(addTodo)

  failure(): string | undefined {
    return this.add.failure()?.data.title
  }
}
