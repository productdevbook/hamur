import { Component, computed } from "@angular/core"
import { Form, injectAction, injectData, injectForm, read } from "@hamur/adapter-angular"
import { createTodo, removeTodo, loadTodos } from "#server"

export const reads = { todos: read(loadTodos) }

@Component({
  imports: [Form],
  template: `<main>
    <h1>Todos</h1>
    <ul>
      @for (todo of data().todos; track todo) {
        <li>
          <span>{{ todo }}</span>
          <form [hamurForm]="removeTodo">
            <input type="hidden" name="title" [attr.value]="todo" />
            <button>Remove {{ todo }}</button>
          </form>
        </li>
      }
    </ul>
    <p>Todos: {{ data().todos.length }}</p>
    <form [hamurForm]="createTodo">
      <input name="title" />
      <button>Add</button>
    </form>
    @if (creating.pending()) {
      <p>Saving…</p>
    }
    @if (error()) {
      <p>Error: {{ error() }}</p>
    }
    @if (remove.state()?.removed; as removed) {
      <p>Removed: {{ removed }}</p>
    }
  </main>`,
})
export default class Todos {
  readonly createTodo = createTodo
  readonly removeTodo = removeTodo
  private readonly loaded = injectData(reads)
  readonly data = computed(() => this.loaded().todos)
  readonly create = injectAction(createTodo)
  readonly creating = injectForm(createTodo)
  readonly remove = injectAction(removeTodo)
  readonly error = computed(
    () => (this.create.failure()?.data as { errors?: { title?: string } } | undefined)?.errors?.title,
  )
}
