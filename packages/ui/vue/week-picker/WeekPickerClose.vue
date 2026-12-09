<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { WeekPicker as WeekPickerPrimitive } from '@hamur/ui-vue/week-picker'
import { weekPickerCloseClassName } from '../../styles/week-picker.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <WeekPickerPrimitive.Close
    data-slot="week-picker-close"
    :class="
      cn(buttonVariants({ variant: 'outline', size: 'sm' }), weekPickerCloseClassName, props.class)
    "
  >
    <slot />
  </WeekPickerPrimitive.Close>
</template>
