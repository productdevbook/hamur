import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { Fieldset } from '@hamur/ui-angular/fieldset'
import { Form } from '@hamur/ui-angular/form'
import { Repeater } from '@hamur/ui-angular/repeater'

@Component({
  selector: 'repeater-form-example',
  imports: [Form, Field, Fieldset, Repeater],
  template: `
    <form hamurForm class="stack repeater" [errors]="errors()" (formSubmit)="onFormSubmit($event)">
      <div
        hamurRepeaterRoot
        class="repeater"
        name="phones"
        [defaultValue]="phones"
        [createItem]="createPhone"
        [min]="1"
      >
        <ul hamurRepeaterList #list="hamurRepeaterList" class="repeater-list" aria-label="Phone numbers">
          @for (row of list.rows(); track row.key) {
            <li hamurRepeaterItem class="repeater-item" [value]="row.item">
              <fieldset hamurFieldsetRoot class="repeater-fields">
                <legend hamurFieldsetLegend class="repeater-legend">Phone {{ row.index + 1 }}</legend>
                <div hamurFieldRoot [name]="row.name('number')" class="field">
                  <label hamurFieldLabel>Number</label>
                  <input hamurFieldControl class="input" type="tel" required />
                  <div hamurFieldError class="error"></div>
                </div>
                <div hamurFieldRoot [name]="row.name('kind')" class="field">
                  <label hamurFieldLabel>Kind</label>
                  <input hamurFieldControl class="input" value="mobile" />
                </div>
              </fieldset>
              <button hamurRepeaterRemove class="button repeater-remove">Remove</button>
            </li>
          }
        </ul>
        <div class="row">
          <button hamurRepeaterAdd class="button">Add phone</button>
          <button hamurRepeaterUndo class="button">Undo remove</button>
        </div>
      </div>
      <div class="row">
        <button class="button" type="submit">Save</button>
        <button class="button" type="reset" (click)="reset()">Reset</button>
      </div>
      @if (submitted()) {
        <pre class="repeater-output">{{ submitted() }}</pre>
      }
    </form>
  `,
})
export default class Example {
  phones = [{ id: 'first' }]
  added = 0
  createPhone = () => ({ id: `phone-${(this.added += 1)}` })
  errors = signal<Record<string, string>>({})
  submitted = signal('')

  onFormSubmit(event: { values: Record<string, unknown>; details: { event: Event } }) {
    const form = event.details.event.target as HTMLFormElement
    const short = Object.entries(event.values)
      .filter(([name, value]) => name.endsWith('.number') && String(value).length < 7)
      .map(([name]) => [name, 'Enter at least 7 digits.'])
    this.errors.set(Object.fromEntries(short))
    this.submitted.set(
      short.length
        ? ''
        : [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'),
    )
  }

  reset() {
    this.errors.set({})
    this.submitted.set('')
  }
}
