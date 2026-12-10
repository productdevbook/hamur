import { Label } from '@hamur/ui/solid/label'
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
  NumberFieldScrubArea,
} from '@hamur/ui/solid/number-field'

// shadcn has no Number Field; the content follows the headless Number Field's demo.
export default function NumberFieldDemo() {
  return (
    <NumberField id="number-field-demo" defaultValue={1} min={0}>
      <NumberFieldScrubArea>
        <Label for="number-field-demo">Quantity</Label>
      </NumberFieldScrubArea>
      <NumberFieldGroup>
        <NumberFieldDecrement />
        <NumberFieldInput />
        <NumberFieldIncrement />
      </NumberFieldGroup>
    </NumberField>
  )
}
