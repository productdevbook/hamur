import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'

export default function RadioGroupDemo() {
  return (
    <RadioGroup defaultValue="comfortable" class="w-fit" aria-label="Density">
      <div class="flex items-center gap-3">
        <RadioGroupItem value="default" id="radio-demo-default" />
        <Label for="radio-demo-default">Default</Label>
      </div>
      <div class="flex items-center gap-3">
        <RadioGroupItem value="comfortable" id="radio-demo-comfortable" />
        <Label for="radio-demo-comfortable">Comfortable</Label>
      </div>
      <div class="flex items-center gap-3">
        <RadioGroupItem value="compact" id="radio-demo-compact" />
        <Label for="radio-demo-compact">Compact</Label>
      </div>
    </RadioGroup>
  )
}
