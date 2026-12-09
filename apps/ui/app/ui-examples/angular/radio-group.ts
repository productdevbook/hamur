import { Component } from '@angular/core'
import { Label } from '@/components/ui/label/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group/radio-group'

@Component({
  selector: 'ui-radio-group-demo',
  imports: [Label, RadioGroup, RadioGroupItem],
  template: `
    <div uiRadioGroup defaultValue="comfortable" class="w-fit" aria-label="Density">
      <div class="flex items-center gap-3">
        <span uiRadioGroupItem value="default" id="radio-demo-default"></span>
        <label uiLabel for="radio-demo-default">Default</label>
      </div>
      <div class="flex items-center gap-3">
        <span uiRadioGroupItem value="comfortable" id="radio-demo-comfortable"></span>
        <label uiLabel for="radio-demo-comfortable">Comfortable</label>
      </div>
      <div class="flex items-center gap-3">
        <span uiRadioGroupItem value="compact" id="radio-demo-compact"></span>
        <label uiLabel for="radio-demo-compact">Compact</label>
      </div>
    </div>
  `,
})
export class Example {}
