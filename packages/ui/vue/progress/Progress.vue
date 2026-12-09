<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Progress as ProgressPrimitive } from '@hamur/ui-vue/progress'
import { progressClassName } from '../../styles/progress.ts'
import { cn } from '../../styles/utils.ts'
import ProgressIndicator from './ProgressIndicator.vue'
import ProgressTrack from './ProgressTrack.vue'

// The root renders its slot (a label, a value) and then the track and indicator, as in base-vega.
// `value` is declared because the Base UI root requires it, as React passes it (`null` is
// indeterminate); every other Base UI prop falls through.
const props = defineProps<{ class?: HTMLAttributes['class']; value: number | null }>()
</script>

<template>
  <ProgressPrimitive.Root
    :value="value"
    data-slot="progress"
    :class="cn(progressClassName, props.class)"
  >
    <slot />
    <ProgressTrack>
      <ProgressIndicator />
    </ProgressTrack>
  </ProgressPrimitive.Root>
</template>
