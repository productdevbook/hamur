import { Component, signal } from '@angular/core'
import { Toggle } from '@hamur/ui-angular/toggle'
import { ToggleGroup } from '@hamur/ui-angular/toggle-group'

@Component({
  selector: 'toggle-group-example',
  imports: [Toggle, ToggleGroup],
  template: `
    <div class="stack">
      <div
        hamurToggleGroup
        class="toggle-group"
        aria-label="Alignment"
        [value]="align()"
        (valueChange)="align.set([...$event.value])"
      >
        <button hamurToggle class="toggle" value="left">Left</button>
        <button hamurToggle class="toggle" value="center">Center</button>
        <button hamurToggle class="toggle" value="right">Right</button>
      </div>
      <div
        hamurToggleGroup
        class="toggle-group"
        aria-label="Text style"
        [multiple]="true"
        (valueChange)="styles.set([...$event.value])"
      >
        <button hamurToggle class="toggle" value="bold">Bold</button>
        <button hamurToggle class="toggle" value="italic">Italic</button>
        <button hamurToggle class="toggle" value="underline" disabled>Underline</button>
      </div>
      <p class="muted">
        Align: {{ align().join(', ') || 'none' }}. Styles: {{ styles().join(', ') || 'none' }}
      </p>
    </div>
  `,
})
export default class Example {
  align = signal(['left'])
  styles = signal<string[]>([])
}
