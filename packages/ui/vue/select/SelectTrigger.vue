<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h } from 'vue'
import { Select as SelectPrimitive } from '@hamur/ui-vue/select'
import { selectTriggerClassName, selectTriggerIconClassName } from '../../styles/select.ts'
import { cn } from '../../styles/utils.ts'

const props = withDefaults(
  defineProps<{ class?: HTMLAttributes['class']; size?: 'sm' | 'default' }>(),
  { size: 'default' },
)

// lucide's chevron, hidden from assistive technology; `Select.Icon` renders as it.
const chevron = h(
  'svg',
  {
    xmlns: 'http://www.w3.org/2000/svg',
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
    class: selectTriggerIconClassName,
  },
  [h('path', { d: 'm6 9 6 6 6-6' })],
)
</script>

<template>
  <SelectPrimitive.Trigger
    data-slot="select-trigger"
    :data-size="size"
    :class="cn(selectTriggerClassName, props.class)"
  >
    <slot />
    <SelectPrimitive.Icon :render="chevron" />
  </SelectPrimitive.Trigger>
</template>
