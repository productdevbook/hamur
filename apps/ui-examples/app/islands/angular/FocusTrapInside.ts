import { Component, signal } from '@angular/core'
import { FocusTrap } from '@hamur/ui-angular/focus-trap'

@Component({
  selector: 'focus-trap-inside-example',
  imports: [FocusTrap],
  template: `
    <div class="stack">
      <button class="button" type="button" (click)="open.set(true)">Write a note</button>
      @if (open()) {
        <div class="focus-trap-editor">
          <div #toolbar class="toolbar" role="toolbar" aria-label="Format">
            <button
              class="toolbar-button"
              type="button"
              [attr.aria-pressed]="bold()"
              (click)="bold.set(!bold())"
            >
              Bold
            </button>
            <button
              class="toolbar-button"
              type="button"
              [attr.aria-pressed]="italic()"
              (click)="italic.set(!italic())"
            >
              Italic
            </button>
          </div>
          <div
            hamurFocusTrap
            class="focus-trap-region"
            [inside]="[toolbar]"
            (activeChange)="$event.active || open.set(false)"
          >
            <label class="field">
              <span class="select-label">Note</span>
              <textarea
                class="input focus-trap-textarea"
                [style.font-weight]="bold() ? 600 : null"
                [style.font-style]="italic() ? 'italic' : null"
              ></textarea>
            </label>
            <div class="actions">
              <button class="button" type="button" (click)="open.set(false)">Done</button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export default class Example {
  open = signal(false)
  bold = signal(false)
  italic = signal(false)
}
