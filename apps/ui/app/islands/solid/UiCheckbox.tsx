import { Checkbox } from '@hamur/ui/solid/checkbox'
import { Label } from '@hamur/ui/solid/label'

export default function CheckboxDemo() {
  return (
    <div class="flex items-center gap-2">
      <Checkbox id="terms" />
      <Label for="terms">Accept the terms</Label>
    </div>
  )
}
