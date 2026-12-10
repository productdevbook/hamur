<script setup lang="ts">
import { Checkbox } from '@hamur/ui/vue/checkbox'
import { Label } from '@hamur/ui/vue/label'
</script>

<template>
  <div class="flex items-center gap-2">
    <Checkbox id="terms" />
    <Label for="terms">Accept the terms</Label>
  </div>
</template>
