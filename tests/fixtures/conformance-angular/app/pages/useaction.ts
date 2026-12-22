import { Component, computed } from "@angular/core"
import { Form, injectAction, injectData, read } from "@hamur/adapter-angular"
import { addTodo, getTime, loadUseaction } from "#server"
import FnPending from "../components/FnPending.ts"

export const reads = { useaction: read(loadUseaction) }

@Component({
  imports: [Form, FnPending],
  template: `<main>
    <h1>Use action</h1>
    <ul>
      @for (todo of data().todos; track $index) {
        <li>{{ todo }}</li>
      }
    </ul>
    <p>Todos: {{ data().todos.length }}</p>
    <p>Pending: {{ add.pending() }}</p>
    <p>Last: {{ add.state() ?? "none" }}</p>
    <p>Time: {{ stamp(time.state()) }}</p>
    <button type="button" (click)="time.run()">Get time</button>
    <button type="button" (click)="add.run('one')">Add todo</button>
    <button type="button" (click)="addTwo()">Add two</button>
    <form [hamurForm]="addTodo">
      <input name="title" value="nojs" />
      <button>Add no JS</button>
      <fn-pending />
    </form>
  </main>`,
})
export default class Useaction {
  readonly addTodo = addTodo
  private readonly loaded = injectData(reads)
  readonly data = computed(() => this.loaded().useaction)
  readonly add = injectAction(addTodo)
  readonly time = injectAction(getTime)

  stamp(value: unknown): string {
    return value instanceof Date ? `Date ${value.toISOString()}` : "none"
  }

  addTwo(): void {
    void this.add.run("first")
    void this.add.run("second")
  }
}
