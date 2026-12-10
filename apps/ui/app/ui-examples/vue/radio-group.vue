<script setup lang="ts">
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
</script>

<template>
  <RadioGroup default-value="comfortable" class="w-fit" aria-label="Density">
    <div class="flex items-center gap-3">
      <RadioGroupItem id="radio-demo-default" value="default" />
      <Label for="radio-demo-default">Default</Label>
    </div>
    <div class="flex items-center gap-3">
      <RadioGroupItem id="radio-demo-comfortable" value="comfortable" />
      <Label for="radio-demo-comfortable">Comfortable</Label>
    </div>
    <div class="flex items-center gap-3">
      <RadioGroupItem id="radio-demo-compact" value="compact" />
      <Label for="radio-demo-compact">Compact</Label>
    </div>
  </RadioGroup>
</template>
