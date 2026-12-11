import { Component } from '@angular/core'
import { DateField } from '@hamur/ui-angular/date-field'
import { Field } from '@hamur/ui-angular/field'

@Component({
  selector: 'date-field-locale-example',
  imports: [Field, DateField],
  template: `
    <div class="date-field-locales">
      <div hamurFieldRoot class="field">
        <label hamurFieldLabel>German (de-DE)</label>
        <div
          hamurDateFieldRoot
          class="date-field"
          locale="de-DE"
          today="2026-11-07"
          defaultValue="2026-11-12"
        >
          <div hamurDateFieldInput class="date-field-input"></div>
        </div>
      </div>
      <div hamurFieldRoot class="field">
        <label hamurFieldLabel>Arabic, Egypt (ar-EG)</label>
        <div
          hamurDateFieldRoot
          class="date-field"
          dir="rtl"
          locale="ar-EG"
          today="2026-11-07"
          defaultValue="2026-11-12"
        >
          <div hamurDateFieldInput class="date-field-input"></div>
        </div>
      </div>
    </div>
  `,
})
export default class Example {}
