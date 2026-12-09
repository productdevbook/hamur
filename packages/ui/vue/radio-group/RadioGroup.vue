<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { RadioGroup as RadioGroupPrimitive } from '@hamur/ui-vue/radio-group'
import { radioGroupClassName } from '../../styles/radio-group.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <RadioGroupPrimitive data-slot="radio-group" :class="cn(radioGroupClassName, props.class)">
    <slot />
  </RadioGroupPrimitive>
</template>
