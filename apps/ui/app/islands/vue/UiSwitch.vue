<script setup lang="ts">
import { Switch } from '@hamur/ui/vue/switch'
import { Label } from '@hamur/ui/vue/label'
</script>

<template>
  <div class="flex items-center gap-2">
    <Switch id="airplane" :default-checked="true" />
    <Label for="airplane">Airplane mode</Label>
  </div>
</template>
