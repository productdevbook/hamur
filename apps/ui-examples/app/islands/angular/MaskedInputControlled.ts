import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { formatMaskedInput, MaskedInput } from '@hamur/ui-angular/masked-input'

@Component({
  selector: 'masked-input-controlled-example',
  imports: [Field, MaskedInput],
  template: `
    <div class="stack">
      <div hamurFieldRoot name="phone" class="field">
        <label hamurFieldLabel>Phone number</label>
        <div
          hamurMaskedInputRoot
          class="masked-input"
          [mask]="mask"
          [value]="value()"
          (valueChange)="changed($event.value, $event.details)"
        >
          <input
            hamurMaskedInputInput
            class="input masked-input-input"
            autocomplete="tel-national"
          />
          <span hamurMaskedInputGuide class="masked-input-guide"></span>
        </div>
        <p hamurFieldDescription class="muted">10 digits, area code first.</p>
      </div>
      <div class="row">
        <button class="button" type="button" (click)="value.set('2125550123')">Fill</button>
        <button class="button" type="button" (click)="value.set('')">Clear</button>
      </div>
      <p class="muted masked-input-raw">Raw: {{ value() || '(empty)' }}</p>
      <p class="muted masked-input-formatted">Formatted: {{ formatted() || '(empty)' }}</p>
      <p class="muted masked-input-change">Last change: {{ change() }}</p>
    </div>
  `,
})
export default class Example {
  mask = '(999) 999-9999'
  value = signal('212555')
  change = signal('none yet')

  formatted() {
    return formatMaskedInput(this.value(), this.mask)
  }

  changed(next: string, details: { reason: string; complete: boolean }) {
    this.value.set(next)
    this.change.set(`${details.reason}, ${details.complete ? 'complete' : 'incomplete'}`)
  }
}
