import { Component, signal } from '@angular/core'
import { FocusTrap } from '@hamur/ui-angular/focus-trap'

@Component({
  selector: 'focus-trap-inline-example',
  imports: [FocusTrap],
  template: `
    <div class="stack">
      <div class="row focus-trap-summary">
        <span>{{ address() }}</span>
        <button class="button" type="button" (click)="edit()">Edit address</button>
      </div>
      <div
        hamurFocusTrap
        class="focus-trap-region"
        [modal]="false"
        [active]="editing()"
        (activeChange)="editing.set($event.active)"
        [hidden]="!editing()"
      >
        <form class="stack" (submit)="save($event)">
          <label class="field">
            <span class="select-label">Address</span>
            <input class="input" [value]="draft()" (input)="draft.set(field($event).value)" />
          </label>
          <div class="actions">
            <button class="button" type="button" (click)="editing.set(false)">Cancel</button>
            <button class="button" type="submit">Save</button>
          </div>
        </form>
      </div>
      <p class="muted">
        While editing, Tab wraps inside the form; the rest of the page still takes a click.
      </p>
    </div>
  `,
})
export default class Example {
  editing = signal(false)
  address = signal('12 Harbour Street, Leith')
  draft = signal('')

  field(event: Event) {
    return event.target as HTMLInputElement
  }

  edit() {
    this.draft.set(this.address())
    this.editing.set(true)
  }

  save(event: Event) {
    event.preventDefault()
    this.address.set(this.draft())
    this.editing.set(false)
  }
}
