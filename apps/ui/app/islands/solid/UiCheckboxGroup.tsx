import { Checkbox } from '@hamur/ui/solid/checkbox'
import { CheckboxGroup } from '@hamur/ui/solid/checkbox-group'
import { Label } from '@hamur/ui/solid/label'

// shadcn has no Checkbox Group; the content is the headless Checkbox Group's.
export default function CheckboxGroupDemo() {
  return (
    <CheckboxGroup aria-labelledby="checkbox-group-demo-apples" defaultValue={['fuji-apple']}>
      <div id="checkbox-group-demo-apples" class="text-sm font-medium">
        Apples
      </div>
      <div class="flex items-center gap-2">
        <Checkbox id="checkbox-group-demo-fuji" name="fuji-apple" value="fuji-apple" />
        <Label for="checkbox-group-demo-fuji">Fuji</Label>
      </div>
      <div class="flex items-center gap-2">
        <Checkbox id="checkbox-group-demo-gala" name="gala-apple" value="gala-apple" />
        <Label for="checkbox-group-demo-gala">Gala</Label>
      </div>
      <div class="flex items-center gap-2">
        <Checkbox
          id="checkbox-group-demo-granny"
          name="granny-smith-apple"
          value="granny-smith-apple"
        />
        <Label for="checkbox-group-demo-granny">Granny Smith</Label>
      </div>
    </CheckboxGroup>
  )
}
