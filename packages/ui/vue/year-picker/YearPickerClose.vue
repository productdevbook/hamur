<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { YearPicker as YearPickerPrimitive } from '@hamur/ui-vue/year-picker'
import { yearPickerCloseClassName } from '../../styles/year-picker.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <YearPickerPrimitive.Close
    data-slot="year-picker-close"
    :class="
      cn(buttonVariants({ variant: 'outline', size: 'sm' }), yearPickerCloseClassName, props.class)
    "
  >
    <slot />
  </YearPickerPrimitive.Close>
</template>
