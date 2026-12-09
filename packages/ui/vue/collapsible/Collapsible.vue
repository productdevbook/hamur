<script setup lang="ts">
import { Collapsible as CollapsiblePrimitive } from '@hamur/ui-vue/collapsible'

// No classes, as in base-vega: the app styles the trigger and panel. `class`, `v-model:open` and
// every Base UI prop fall through.
</script>

<template>
  <CollapsiblePrimitive.Root data-slot="collapsible">
    <slot />
  </CollapsiblePrimitive.Root>
</template>
