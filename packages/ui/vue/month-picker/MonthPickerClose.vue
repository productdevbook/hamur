<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MonthPicker as MonthPickerPrimitive } from '@hamur/ui-vue/month-picker'
import { monthPickerCloseClassName } from '../../styles/month-picker.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MonthPickerPrimitive.Close
    data-slot="month-picker-close"
    :class="
      cn(buttonVariants({ variant: 'outline', size: 'sm' }), monthPickerCloseClassName, props.class)
    "
  >
    <slot />
  </MonthPickerPrimitive.Close>
</template>
