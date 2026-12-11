import { DateField } from '@hamur/ui-react/date-field'
import { Field } from '@hamur/ui-react/field'

export default function DateFieldLocaleExample() {
  return (
    <div className="date-field-locales">
      <Field.Root className="field">
        <Field.Label>German (de-DE)</Field.Label>
        <DateField.Root
          className="date-field"
          locale="de-DE"
          today="2026-11-07"
          defaultValue="2026-11-12"
        >
          <DateField.Input className="date-field-input" />
        </DateField.Root>
      </Field.Root>
      <Field.Root className="field">
        <Field.Label>Arabic, Egypt (ar-EG)</Field.Label>
        <DateField.Root
          className="date-field"
          dir="rtl"
          locale="ar-EG"
          today="2026-11-07"
          defaultValue="2026-11-12"
        >
          <DateField.Input className="date-field-input" />
        </DateField.Root>
      </Field.Root>
    </div>
  )
}
