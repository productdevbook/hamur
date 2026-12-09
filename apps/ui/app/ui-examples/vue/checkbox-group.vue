<script setup lang="ts">
import { Checkbox } from '@/components/ui/checkbox'
import { CheckboxGroup } from '@/components/ui/checkbox-group'
import { Label } from '@/components/ui/label'
</script>

<template>
  <CheckboxGroup aria-labelledby="checkbox-group-demo-apples" :default-value="['fuji-apple']">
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
</template>
