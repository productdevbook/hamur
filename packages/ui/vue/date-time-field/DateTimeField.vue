<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DateTimeField as DateTimeFieldPrimitive } from '@hamur/ui-vue/date-time-field'
import { dateTimeFieldClassName } from '../../styles/date-time-field.ts'
import { cn } from '../../styles/utils.ts'

// No shadcn item: one name per Base UI part (docs/design/log/date-field.md).
// `v-model:value` and every Base UI prop and event fall through.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DateTimeFieldPrimitive.Root
    data-slot="date-time-field"
    :class="cn(dateTimeFieldClassName, props.class)"
  >
    <slot />
  </DateTimeFieldPrimitive.Root>
</template>
