<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Progress as ProgressPrimitive } from '@hamur/ui-vue/progress'
import { progressLabelClassName } from '../../styles/progress.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ProgressPrimitive.Label
    data-slot="progress-label"
    :class="cn(progressLabelClassName, props.class)"
  >
    <slot />
  </ProgressPrimitive.Label>
</template>
