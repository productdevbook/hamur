<script setup lang="ts">
import { Badge } from '@hamur/ui/vue/badge'
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <Badge>Badge</Badge>
    <Badge variant="secondary">Secondary</Badge>
    <Badge variant="outline">Outline</Badge>
    <Badge variant="destructive">Destructive</Badge>
  </div>
</template>
