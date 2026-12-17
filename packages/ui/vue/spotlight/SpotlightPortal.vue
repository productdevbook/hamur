<script setup lang="ts">
import { Spotlight as SpotlightPrimitive } from '@hamur/ui-vue/spotlight'
</script>

<template>
  <SpotlightPrimitive.Portal data-slot="spotlight-portal">
    <slot />
  </SpotlightPrimitive.Portal>
</template>
