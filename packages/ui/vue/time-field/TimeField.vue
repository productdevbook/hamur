<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TimeField as TimeFieldPrimitive } from '@hamur/ui-vue/time-field'
import { timeFieldClassName } from '../../styles/time-field.ts'
import { cn } from '../../styles/utils.ts'

// No shadcn item: one name per Base UI part (docs/design/log/date-field.md).
// `v-model:value` and every Base UI prop and event fall through.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TimeFieldPrimitive.Root data-slot="time-field" :class="cn(timeFieldClassName, props.class)">
    <slot />
  </TimeFieldPrimitive.Root>
</template>
