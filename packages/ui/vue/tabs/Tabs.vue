<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Tabs as TabsPrimitive } from '@hamur/ui-vue/tabs'
import { tabsClassName } from '../../styles/tabs.ts'
import { cn } from '../../styles/utils.ts'

// `orientation` reaches the Base UI root (base-vega only writes `data-orientation`), so the arrow
// keys follow it, as in Toggle Group. `v-model:value` and every Base UI prop fall through.
const props = withDefaults(
  defineProps<{ class?: HTMLAttributes['class']; orientation?: 'horizontal' | 'vertical' }>(),
  { orientation: 'horizontal' },
)
</script>

<template>
  <TabsPrimitive.Root
    data-slot="tabs"
    :data-orientation="orientation"
    :orientation="orientation"
    :class="cn(tabsClassName, props.class)"
  >
    <slot />
  </TabsPrimitive.Root>
</template>
