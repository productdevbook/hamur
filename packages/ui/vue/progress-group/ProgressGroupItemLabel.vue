<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ProgressGroup as ProgressGroupPrimitive } from '@hamur/ui-vue/progress-group'
import { progressGroupItemLabelClassName } from '../../styles/progress-group.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ProgressGroupPrimitive.ItemLabel
    data-slot="progress-group-item-label"
    :class="cn(progressGroupItemLabelClassName, props.class)"
  >
    <slot />
  </ProgressGroupPrimitive.ItemLabel>
</template>
