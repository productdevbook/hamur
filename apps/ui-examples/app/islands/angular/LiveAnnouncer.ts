import { Component, signal } from '@angular/core'
import { LiveAnnouncer, announce } from '@hamur/ui-angular/live-announcer'

@Component({
  selector: 'live-announcer-example',
  imports: [LiveAnnouncer],
  template: `
    <div class="stack">
      <div hamurLiveAnnouncer></div>
      <div class="actions">
        <button class="button" type="button" (click)="add()">Add item</button>
        <button class="button danger" type="button" (click)="fail()">Add with error</button>
      </div>
      <ul class="la-list">
        @for (item of items(); track item) {
          <li>{{ item }}</li>
        }
      </ul>
      <p class="muted">
        Announced: <span class="la-said">{{ said() }}</span>
      </p>
    </div>
  `,
})
export default class Example {
  readonly items = signal<string[]>([])
  readonly said = signal('Nothing yet')

  add() {
    this.items.update((list) => [...list, `Item ${list.length + 1}`])
    announce('Item added')
    this.said.set('Item added (polite)')
  }

  fail() {
    announce('Could not add item', { politeness: 'assertive' })
    this.said.set('Could not add item (assertive)')
  }
}
