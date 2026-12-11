import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'
import { Listbox } from '@hamur/ui-angular/listbox'

@Component({
  selector: 'listbox-form-example',
  imports: [Form, Field, Listbox],
  template: `
    <form hamurForm class="stack" (formSubmit)="onFormSubmit($event.details.event)">
      <div hamurFieldRoot name="size" class="field">
        <label hamurFieldLabel class="listbox-label">Size</label>
        <div hamurListboxRoot class="listbox" required>
          @for (size of sizes; track size.value) {
            <div hamurListboxItem [value]="size.value" class="listbox-item">
              <span hamurListboxItemIndicator class="listbox-item-indicator">✓</span>
              <div hamurListboxItemText class="listbox-item-text">{{ size.label }}</div>
            </div>
          }
        </div>
        <div hamurFieldError class="error"></div>
      </div>
      <div hamurFieldRoot name="toppings" class="field">
        <label hamurFieldLabel class="listbox-label">Toppings</label>
        <div
          hamurListboxRoot
          class="listbox"
          [multiple]="true"
          [defaultValue]="['cheese', 'olives']"
        >
          @for (topping of toppings; track topping.value) {
            <div hamurListboxItem [value]="topping.value" class="listbox-item">
              <span hamurListboxItemIndicator class="listbox-item-indicator">✓</span>
              <div hamurListboxItemText class="listbox-item-text">{{ topping.label }}</div>
            </div>
          }
        </div>
      </div>
      <button class="button" type="submit">Order</button>
      @if (submitted()) {
        <pre class="output">{{ submitted() }}</pre>
      }
    </form>
  `,
})
export default class Example {
  sizes = [
    { value: 'small', label: 'Small' },
    { value: 'medium', label: 'Medium' },
    { value: 'large', label: 'Large' },
  ]
  toppings = [
    { value: 'cheese', label: 'Cheese' },
    { value: 'olives', label: 'Olives' },
    { value: 'peppers', label: 'Peppers' },
  ]
  submitted = signal('')

  onFormSubmit(event: Event) {
    const form = event.target as HTMLFormElement
    // A multiple listbox submits one entry per value: toppings=cheese&toppings=olives.
    this.submitted.set([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
  }
}
