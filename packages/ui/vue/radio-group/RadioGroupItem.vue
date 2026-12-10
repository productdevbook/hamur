<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Radio as RadioPrimitive } from '@hamur/ui-vue/radio'
import {
  radioGroupIndicatorClassName,
  radioGroupIndicatorDotClassName,
  radioGroupItemClassName,
} from '../../styles/radio-group.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <RadioPrimitive.Root
    data-slot="radio-group-item"
    :class="cn(radioGroupItemClassName, props.class)"
  >
    <RadioPrimitive.Indicator
      data-slot="radio-group-indicator"
      :class="radioGroupIndicatorClassName"
    >
      <span :class="radioGroupIndicatorDotClassName" />
    </RadioPrimitive.Indicator>
  </RadioPrimitive.Root>
</template>
