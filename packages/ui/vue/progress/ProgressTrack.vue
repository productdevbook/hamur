<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Progress as ProgressPrimitive } from '@hamur/ui-vue/progress'
import { progressTrackClassName } from '../../styles/progress.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ProgressPrimitive.Track
    data-slot="progress-track"
    :class="cn(progressTrackClassName, props.class)"
  >
    <slot />
  </ProgressPrimitive.Track>
</template>
