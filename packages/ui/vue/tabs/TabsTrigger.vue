<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Tabs as TabsPrimitive } from '@hamur/ui-vue/tabs'
import { tabsTriggerClassName } from '../../styles/tabs.ts'
import { cn } from '../../styles/utils.ts'

// `value` is declared because the Base UI tab requires it (any value, as Base UI types it).
const props = defineProps<{ class?: HTMLAttributes['class']; value: unknown }>()
</script>

<template>
  <TabsPrimitive.Tab
    :value="value"
    data-slot="tabs-trigger"
    :class="cn(tabsTriggerClassName, props.class)"
  >
    <slot />
  </TabsPrimitive.Tab>
</template>
