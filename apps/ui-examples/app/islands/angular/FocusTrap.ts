import { Component, signal } from '@angular/core'
import { FocusTrap } from '@hamur/ui-angular/focus-trap'

@Component({
  selector: 'focus-trap-example',
  imports: [FocusTrap],
  template: `
    <div class="stack">
      <button class="button" type="button" (click)="open.set(true)">Open panel</button>
      @if (open()) {
        <div class="backdrop"></div>
        <div
          hamurFocusTrap
          class="focus-trap-panel"
          role="group"
          aria-label="Quick note"
          (activeChange)="$event.active || open.set(false)"
        >
          <h2 class="dialog-title">Quick note</h2>
          <p class="muted">Tab stays in this panel and the page behind it is inert.</p>
          <label class="field">
            <span class="select-label">Title</span>
            <input class="input" />
          </label>
          <div class="actions">
            <button class="button" type="button" (click)="open.set(false)">Cancel</button>
            <button class="button" type="button" (click)="open.set(false)">Save</button>
          </div>
        </div>
      }
    </div>
  `,
})
export default class Example {
  open = signal(false)
}
