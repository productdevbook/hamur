import { Component, signal } from "@angular/core"
import { Island, Link } from "@hamur/adapter-angular"
import First from "#app/islands/react/Counter"
import Second from "#app/islands/vue/Counter"

@Component({
  imports: [Island, Link],
  template: `<main>
    <h1>Angular host</h1>
    <hamur-island [component]="first" [props]="{ start: 1, label: 'React' }" />
    <hamur-island [component]="second" [props]="{ start: 2, label: label() }" />
    <button type="button" (click)="label.set('View')">Rename</button>
    <a hamurLink="/other">Other</a>
  </main>`,
})
export default class Home {
  readonly first = First
  readonly second = Second
  readonly label = signal("Vue")
}
