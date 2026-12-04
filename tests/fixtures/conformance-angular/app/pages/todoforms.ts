import { Component } from "@angular/core"
import { Form, injectForm } from "@hamur/adapter-angular"
import { actionTodoforms } from "#server"

@Component({
  imports: [Form],
  template: `<main>
    <h1>Todo forms</h1>
    @for (n of rows; track n) {
      <form [hamurForm]="actionTodoforms" [instance]="n">
        <input type="hidden" name="title" [attr.value]="'todo ' + n" />
        <button>Save {{ n }}</button>
        <p>Row {{ n }} pending: {{ form.for(n).pending() }}</p>
      </form>
    }
  </main>`,
})
export default class Todoforms {
  readonly actionTodoforms = actionTodoforms
  readonly rows = [1, 2, 3]
  readonly form = injectForm(actionTodoforms)
}
