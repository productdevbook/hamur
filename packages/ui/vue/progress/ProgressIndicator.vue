<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Progress as ProgressPrimitive } from '@hamur/ui-vue/progress'
import { progressIndicatorClassName } from '../../styles/progress.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ProgressPrimitive.Indicator
    data-slot="progress-indicator"
    :class="cn(progressIndicatorClassName, props.class)"
  />
</template>
