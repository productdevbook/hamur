import { Checkbox } from '@hamur/ui/react/checkbox'
import { Label } from '@hamur/ui/react/label'

export default function CheckboxDemo() {
  return (
    <div className="flex items-center gap-2">
      <Checkbox id="terms" />
      <Label htmlFor="terms">Accept the terms</Label>
    </div>
  )
}
