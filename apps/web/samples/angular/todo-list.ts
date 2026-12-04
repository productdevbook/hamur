import { Component } from "@angular/core"
import { Link, injectData } from "@hamur/adapter-angular"

interface TodoPage {
  items: Array<{ id: number; title: string }>
  nextCursor: string | null
}

@Component({
  imports: [Link],
  template: `<main>
    <ul>
      @for (todo of data().items; track todo.id) {
        <li>{{ todo.title }}</li>
      }
    </ul>
    @if (data().nextCursor; as cursor) {
      <a [hamurLink]="'/todos?cursor=' + cursor">Next page</a>
    } @else {
      <p>That is every todo.</p>
    }
  </main>`,
})
export default class Todos {
  readonly data = injectData<TodoPage>()
}
