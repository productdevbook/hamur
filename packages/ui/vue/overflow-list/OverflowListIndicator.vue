<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { OverflowList as OverflowListPrimitive } from '@hamur/ui-vue/overflow-list'
import { overflowListIndicatorClassName } from '../../styles/overflow-list.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <OverflowListPrimitive.Indicator
    v-slot="slotProps"
    data-slot="overflow-list-indicator"
    :class="cn(overflowListIndicatorClassName, props.class)"
  >
    <slot v-bind="slotProps" />
  </OverflowListPrimitive.Indicator>
</template>
