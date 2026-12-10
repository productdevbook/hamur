<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Tabs as TabsPrimitive } from '@hamur/ui-vue/tabs'
import { tabsContentClassName } from '../../styles/tabs.ts'
import { cn } from '../../styles/utils.ts'

// `value` is declared because the Base UI panel requires it (any value, as Base UI types it).
const props = defineProps<{ class?: HTMLAttributes['class']; value: unknown }>()
</script>

<template>
  <TabsPrimitive.Panel
    :value="value"
    data-slot="tabs-content"
    :class="cn(tabsContentClassName, props.class)"
  >
    <slot />
  </TabsPrimitive.Panel>
</template>
