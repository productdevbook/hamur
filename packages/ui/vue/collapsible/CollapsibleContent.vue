<script setup lang="ts">
import { Collapsible as CollapsiblePrimitive } from '@hamur/ui-vue/collapsible'
</script>

<template>
  <CollapsiblePrimitive.Panel data-slot="collapsible-content">
    <slot />
  </CollapsiblePrimitive.Panel>
</template>
