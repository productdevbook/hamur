import { DateField } from '@hamur/ui-solid/date-field'
import { Field } from '@hamur/ui-solid/field'

export default function DateFieldLocaleExample() {
  return (
    <div class="date-field-locales">
      <Field.Root class="field">
        <Field.Label>German (de-DE)</Field.Label>
        <DateField.Root
          class="date-field"
          locale="de-DE"
          today="2026-11-07"
          defaultValue="2026-11-12"
        >
          <DateField.Input class="date-field-input" />
        </DateField.Root>
      </Field.Root>
      <Field.Root class="field">
        <Field.Label>Arabic, Egypt (ar-EG)</Field.Label>
        <DateField.Root
          class="date-field"
          dir="rtl"
          locale="ar-EG"
          today="2026-11-07"
          defaultValue="2026-11-12"
        >
          <DateField.Input class="date-field-input" />
        </DateField.Root>
      </Field.Root>
    </div>
  )
}
