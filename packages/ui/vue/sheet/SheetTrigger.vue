<script setup lang="ts">
import { Dialog as SheetPrimitive } from '@hamur/ui-vue/dialog'
</script>

<template>
  <SheetPrimitive.Trigger data-slot="sheet-trigger">
    <slot />
  </SheetPrimitive.Trigger>
</template>
