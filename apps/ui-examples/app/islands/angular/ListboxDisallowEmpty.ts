import { Component, signal } from '@angular/core'
import { Listbox } from '@hamur/ui-angular/listbox'

@Component({
  selector: 'listbox-disallow-empty-example',
  imports: [Listbox],
  template: `
    <div class="field">
      <div id="listbox-notify-label" class="listbox-label">Notify me by</div>
      <div
        hamurListboxRoot
        class="listbox"
        aria-labelledby="listbox-notify-label"
        [multiple]="true"
        [disallowEmptySelection]="true"
        [value]="value()"
        (valueChange)="value.set($event.value)"
      >
        @for (channel of channels; track channel.value) {
          <div hamurListboxItem [value]="channel.value" class="listbox-item">
            <span hamurListboxItemIndicator class="listbox-item-indicator">✓</span>
            <div hamurListboxItemText class="listbox-item-text">{{ channel.label }}</div>
          </div>
        }
      </div>
      <p class="muted">Selected: {{ value().join(', ') }}</p>
    </div>
  `,
})
export default class Example {
  channels = [
    { value: 'email', label: 'Email' },
    { value: 'sms', label: 'SMS' },
    { value: 'push', label: 'Push' },
  ]
  value = signal<string[]>(['email'])
}
