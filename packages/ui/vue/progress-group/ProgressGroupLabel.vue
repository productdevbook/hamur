<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ProgressGroup as ProgressGroupPrimitive } from '@hamur/ui-vue/progress-group'
import { progressGroupLabelClassName } from '../../styles/progress-group.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ProgressGroupPrimitive.Label
    data-slot="progress-group-label"
    :class="cn(progressGroupLabelClassName, props.class)"
  >
    <slot />
  </ProgressGroupPrimitive.Label>
</template>
