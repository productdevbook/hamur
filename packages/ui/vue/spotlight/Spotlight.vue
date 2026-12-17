<script setup lang="ts">
import { Spotlight as SpotlightPrimitive } from '@hamur/ui-vue/spotlight'

// No shadcn item: one name per Base UI part; `v-model:value` and every Base UI prop fall through.
</script>

<template>
  <SpotlightPrimitive.Root>
    <slot />
  </SpotlightPrimitive.Root>
</template>
