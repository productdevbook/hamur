import { Label } from '@hamur/ui/react/label'
import { RadioGroup, RadioGroupItem } from '@hamur/ui/react/radio-group'

export default function RadioGroupDemo() {
  return (
    <RadioGroup defaultValue="comfortable" className="w-fit" aria-label="Density">
      <div className="flex items-center gap-3">
        <RadioGroupItem value="default" id="radio-demo-default" />
        <Label htmlFor="radio-demo-default">Default</Label>
      </div>
      <div className="flex items-center gap-3">
        <RadioGroupItem value="comfortable" id="radio-demo-comfortable" />
        <Label htmlFor="radio-demo-comfortable">Comfortable</Label>
      </div>
      <div className="flex items-center gap-3">
        <RadioGroupItem value="compact" id="radio-demo-compact" />
        <Label htmlFor="radio-demo-compact">Compact</Label>
      </div>
    </RadioGroup>
  )
}
