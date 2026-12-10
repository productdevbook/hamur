<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ProgressGroup as ProgressGroupPrimitive } from '@hamur/ui-vue/progress-group'
import { progressGroupIndicatorClassName } from '../../styles/progress-group.ts'
import { cn } from '../../styles/utils.ts'

// `index` is declared because the Base UI part requires it.
const props = defineProps<{ class?: HTMLAttributes['class']; index: number }>()
</script>

<template>
  <ProgressGroupPrimitive.Indicator
    :index="index"
    data-slot="progress-group-indicator"
    :class="cn(progressGroupIndicatorClassName, props.class)"
  />
</template>
