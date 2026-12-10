<script setup lang="ts">
import { Collapsible as CollapsiblePrimitive } from '@hamur/ui-vue/collapsible'
</script>

<template>
  <CollapsiblePrimitive.Trigger data-slot="collapsible-trigger">
    <slot />
  </CollapsiblePrimitive.Trigger>
</template>
