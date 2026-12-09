<script setup lang="ts">
import { Tour as TourPrimitive } from '@hamur/ui-vue/tour'
</script>

<template>
  <TourPrimitive.Portal data-slot="tour-portal">
    <slot />
  </TourPrimitive.Portal>
</template>
