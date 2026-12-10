<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DateField as DateFieldPrimitive } from '@hamur/ui-vue/date-field'
import { dateFieldClassName } from '../../styles/date-field.ts'
import { cn } from '../../styles/utils.ts'

// No shadcn item: one name per Base UI part (docs/design/log/date-field.md).
// `v-model:value` and every Base UI prop and event fall through.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DateFieldPrimitive.Root data-slot="date-field" :class="cn(dateFieldClassName, props.class)">
    <slot />
  </DateFieldPrimitive.Root>
</template>
