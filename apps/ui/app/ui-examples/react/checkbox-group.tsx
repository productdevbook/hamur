import { Checkbox } from '@hamur/ui/react/checkbox'
import { CheckboxGroup } from '@hamur/ui/react/checkbox-group'
import { Label } from '@hamur/ui/react/label'

// shadcn has no Checkbox Group; the content is the headless Checkbox Group's.
export default function CheckboxGroupDemo() {
  return (
    <CheckboxGroup aria-labelledby="checkbox-group-demo-apples" defaultValue={['fuji-apple']}>
      <div id="checkbox-group-demo-apples" className="text-sm font-medium">
        Apples
      </div>
      <div className="flex items-center gap-2">
        <Checkbox id="checkbox-group-demo-fuji" name="fuji-apple" value="fuji-apple" />
        <Label htmlFor="checkbox-group-demo-fuji">Fuji</Label>
      </div>
      <div className="flex items-center gap-2">
        <Checkbox id="checkbox-group-demo-gala" name="gala-apple" value="gala-apple" />
        <Label htmlFor="checkbox-group-demo-gala">Gala</Label>
      </div>
      <div className="flex items-center gap-2">
        <Checkbox
          id="checkbox-group-demo-granny"
          name="granny-smith-apple"
          value="granny-smith-apple"
        />
        <Label htmlFor="checkbox-group-demo-granny">Granny Smith</Label>
      </div>
    </CheckboxGroup>
  )
}
