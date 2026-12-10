<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ProgressGroup as ProgressGroupPrimitive } from '@hamur/ui-vue/progress-group'
import { progressGroupTrackClassName } from '../../styles/progress-group.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ProgressGroupPrimitive.Track
    data-slot="progress-group-track"
    :class="cn(progressGroupTrackClassName, props.class)"
  >
    <slot />
  </ProgressGroupPrimitive.Track>
</template>
