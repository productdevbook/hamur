import { Component, signal } from '@angular/core'
import { Clipboard, type ClipboardStatusChangeEvent } from '@hamur/ui-angular/clipboard'

@Component({
  selector: 'clipboard-link-example',
  imports: [Clipboard],
  template: `
    <div class="stack">
      <div
        hamurClipboardRoot
        class="clipboard clipboard-field"
        value="https://example.com/r/42"
        (statusChange)="onStatusChange($event)"
      >
        <label hamurClipboardLabel class="clipboard-label">Share link</label>
        <input hamurClipboardInput class="input clipboard-input" />
        <button hamurClipboardTrigger class="button button-square">
          <span hamurClipboardIndicator class="clipboard-indicator">
            <svg class="clipboard-icon-copy" width="16" height="16" viewBox="0 0 24 24">
              <rect width="14" height="14" x="8" y="8" rx="2" />
              <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
            </svg>
            <svg class="clipboard-icon-copied" width="16" height="16" viewBox="0 0 24 24">
              <path d="M20 6 9 17l-5-5" />
            </svg>
            <svg class="clipboard-icon-failed" width="16" height="16" viewBox="0 0 24 24">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </span>
        </button>
      </div>
      <p class="muted clipboard-log">status {{ status() }}</p>
    </div>
  `,
})
export default class Example {
  status = signal('idle')

  onStatusChange({ value, details }: ClipboardStatusChangeEvent) {
    this.status.set(details.failure ? `${value} · ${details.failure}` : value)
  }
}
