<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Timer as TimerPrimitive } from '@hamur/ui-vue/timer'
import { timerLabelClassName } from '../../styles/timer.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TimerPrimitive.Label data-slot="timer-label" :class="cn(timerLabelClassName, props.class)">
    <slot />
  </TimerPrimitive.Label>
</template>
