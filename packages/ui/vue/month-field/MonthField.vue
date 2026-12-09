<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MonthField as MonthFieldPrimitive } from '@hamur/ui-vue/month-field'
import { monthFieldClassName } from '../../styles/month-field.ts'
import { cn } from '../../styles/utils.ts'

// No shadcn item: one name per Base UI part (docs/design/log/month-year-picker.md).
// `v-model:value` and every Base UI prop and event fall through.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MonthFieldPrimitive.Root data-slot="month-field" :class="cn(monthFieldClassName, props.class)">
    <slot />
  </MonthFieldPrimitive.Root>
</template>
