<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Timer as TimerPrimitive } from '@hamur/ui-vue/timer'
import { timerClassName } from '../../styles/timer.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TimerPrimitive.Root data-slot="timer" :class="cn(timerClassName, props.class)">
    <slot />
  </TimerPrimitive.Root>
</template>
