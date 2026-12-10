<script setup lang="ts">
import { Checkbox } from '@hamur/ui/vue/checkbox'
import { Label } from '@hamur/ui/vue/label'
</script>

<template>
  <div class="flex items-center gap-2">
    <Checkbox id="label-demo-terms" />
    <Label for="label-demo-terms">Accept terms and conditions</Label>
  </div>
</template>
