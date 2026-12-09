<script setup lang="ts">
import { ColorSwatch } from '@/components/ui/color-swatch'
</script>

<!-- shadcn has no ColorSwatch; the content follows the headless ColorSwatch's demo. -->
<template>
  <div class="flex items-center gap-2">
    <ColorSwatch color="#ef4444" />
    <ColorSwatch color="#3366ff" />
    <ColorSwatch color="#3366ff80" />
    <ColorSwatch :color="null" />
  </div>
</template>
