<script setup lang="ts">
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
</script>

<template>
  <div class="flex items-center gap-2">
    <Switch id="airplane" :default-checked="true" />
    <Label for="airplane">Airplane mode</Label>
  </div>
</template>
