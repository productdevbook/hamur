<script lang="ts">
  import { Checkbox } from '@hamur/ui/svelte/checkbox/index.js'
  import { CheckboxGroup } from '@hamur/ui/svelte/checkbox-group/index.js'
  import { Label } from '@hamur/ui/svelte/label/index.js'
</script>

<!-- shadcn has no Checkbox Group; the content is the headless Checkbox Group's. -->
<CheckboxGroup aria-labelledby="checkbox-group-demo-apples" defaultValue={['fuji-apple']}>
  <div id="checkbox-group-demo-apples" class="text-sm font-medium">Apples</div>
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
