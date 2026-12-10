import { Checkbox } from '@hamur/ui/react/checkbox'
import { Label } from '@hamur/ui/react/label'

export default function LabelDemo() {
  return (
    <div className="flex items-center gap-2">
      <Checkbox id="label-demo-terms" />
      <Label htmlFor="label-demo-terms">Accept terms and conditions</Label>
    </div>
  )
}
