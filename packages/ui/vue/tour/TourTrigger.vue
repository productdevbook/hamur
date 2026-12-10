<script setup lang="ts">
import { Tour as TourPrimitive } from '@hamur/ui-vue/tour'
</script>

<template>
  <TourPrimitive.Trigger data-slot="tour-trigger">
    <slot />
  </TourPrimitive.Trigger>
</template>
