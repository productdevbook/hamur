<script setup lang="ts">
import { Label } from '@hamur/ui/vue/label'
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
  NumberFieldScrubArea,
} from '@hamur/ui/vue/number-field'
</script>

<!-- shadcn has no Number Field; the content follows the headless Number Field's demo. -->
<template>
  <NumberField id="number-field-demo" :default-value="1" :min="0">
    <NumberFieldScrubArea>
      <Label for="number-field-demo">Quantity</Label>
    </NumberFieldScrubArea>
    <NumberFieldGroup>
      <NumberFieldDecrement />
      <NumberFieldInput />
      <NumberFieldIncrement />
    </NumberFieldGroup>
  </NumberField>
</template>
