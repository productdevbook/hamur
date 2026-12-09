<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { YearField as YearFieldPrimitive } from '@hamur/ui-vue/year-field'
import { yearFieldClassName } from '../../styles/year-field.ts'
import { cn } from '../../styles/utils.ts'

// No shadcn item: one name per Base UI part (docs/design/log/month-year-picker.md).
// `v-model:value` and every Base UI prop and event fall through.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <YearFieldPrimitive.Root data-slot="year-field" :class="cn(yearFieldClassName, props.class)">
    <slot />
  </YearFieldPrimitive.Root>
</template>
