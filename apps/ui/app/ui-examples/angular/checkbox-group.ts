import { Component } from '@angular/core'
import { Checkbox } from '@/components/ui/checkbox/checkbox'
import { CheckboxGroup } from '@/components/ui/checkbox-group/checkbox-group'
import { Label } from '@/components/ui/label/label'

@Component({
  selector: 'ui-checkbox-group-demo',
  imports: [Checkbox, CheckboxGroup, Label],
  template: `
    <div
      uiCheckboxGroup
      aria-labelledby="checkbox-group-demo-apples"
      [defaultValue]="['fuji-apple']"
    >
      <div id="checkbox-group-demo-apples" class="text-sm font-medium">Apples</div>
      <div class="flex items-center gap-2">
        <span uiCheckbox id="checkbox-group-demo-fuji" name="fuji-apple" value="fuji-apple"></span>
        <label uiLabel for="checkbox-group-demo-fuji">Fuji</label>
      </div>
      <div class="flex items-center gap-2">
        <span uiCheckbox id="checkbox-group-demo-gala" name="gala-apple" value="gala-apple"></span>
        <label uiLabel for="checkbox-group-demo-gala">Gala</label>
      </div>
      <div class="flex items-center gap-2">
        <span
          uiCheckbox
          id="checkbox-group-demo-granny"
          name="granny-smith-apple"
          value="granny-smith-apple"
        ></span>
        <label uiLabel for="checkbox-group-demo-granny">Granny Smith</label>
      </div>
    </div>
  `,
})
export class Example {}
