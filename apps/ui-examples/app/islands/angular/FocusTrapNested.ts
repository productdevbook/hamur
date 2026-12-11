import { Component, signal } from '@angular/core'
import { FocusTrap } from '@hamur/ui-angular/focus-trap'

@Component({
  selector: 'focus-trap-nested-example',
  imports: [FocusTrap],
  template: `
    <div class="stack">
      <button class="button" type="button" (click)="openSettings()">Open settings</button>
      @if (open()) {
        <div
          hamurFocusTrap
          class="focus-trap-region"
          role="group"
          aria-label="Settings"
          (activeChange)="$event.active || open.set(false)"
        >
          <h2 class="dialog-title">Settings</h2>
          <label class="row">
            <input type="checkbox" checked />
            Email me a weekly summary
          </label>
          <div class="actions">
            <button class="button" type="button" (click)="confirming.set(true)">Reset all</button>
            <button class="button" type="button" (click)="open.set(false)">Close</button>
          </div>
          @if (confirming()) {
            <div
              hamurFocusTrap
              class="focus-trap-region"
              role="group"
              aria-label="Reset all settings?"
              (activeChange)="$event.active || confirming.set(false)"
            >
              <p class="muted">Reset all settings? Escape closes this panel first.</p>
              <div class="actions">
                <button class="button" type="button" (click)="confirming.set(false)">Keep</button>
                <button class="button danger" type="button" (click)="confirming.set(false)">
                  Reset
                </button>
              </div>
            </div>
          }
        </div>
      }
    </div>
  `,
})
export default class Example {
  open = signal(false)
  confirming = signal(false)

  openSettings() {
    this.confirming.set(false)
    this.open.set(true)
  }
}
