import { Component } from "@angular/core"
import { Link, injectData, read, searchParam } from "@hamur/adapter-angular"
import { pageTodos } from "#server"

export const reads = { page: read(pageTodos, { cursor: searchParam("cursor"), limit: 10 }) }

@Component({
  imports: [Link],
  template: `<main>
    <ul>
      @for (todo of data().page.items; track todo.id) {
        <li>{{ todo.title }}</li>
      }
    </ul>
    @if (data().page.nextCursor; as cursor) {
      <a [hamurLink]="'/todos?cursor=' + cursor">Next page</a>
    } @else {
      <p>That is every todo.</p>
    }
  </main>`,
})
export default class Todos {
  readonly data = injectData(reads)
}
