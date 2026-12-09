import { Label } from '@/components/ui/label'
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
  NumberFieldScrubArea,
} from '@/components/ui/number-field'

// shadcn has no Number Field; the content follows the headless Number Field's demo.
export default function NumberFieldDemo() {
  return (
    <NumberField id="number-field-demo" defaultValue={1} min={0}>
      <NumberFieldScrubArea>
        <Label htmlFor="number-field-demo">Quantity</Label>
      </NumberFieldScrubArea>
      <NumberFieldGroup>
        <NumberFieldDecrement />
        <NumberFieldInput />
        <NumberFieldIncrement />
      </NumberFieldGroup>
    </NumberField>
  )
}
