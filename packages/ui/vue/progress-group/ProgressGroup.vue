<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ProgressGroup as ProgressGroupPrimitive } from '@hamur/ui-vue/progress-group'
import { progressGroupClassName } from '../../styles/progress-group.ts'
import { cn } from '../../styles/utils.ts'

// No shadcn item: Base UI's component ID as slug (docs/design/log/meter-group.md, decision 55).
// The root renders only its slot, since each Indicator and Item names the index of its value.
// `value` is declared because the Base UI root requires it (`null` is indeterminate); every other
// Base UI prop falls through.
const props = defineProps<{ class?: HTMLAttributes['class']; value: readonly number[] | null }>()
</script>

<template>
  <ProgressGroupPrimitive.Root
    :value="value"
    data-slot="progress-group"
    :class="cn(progressGroupClassName, props.class)"
  >
    <slot />
  </ProgressGroupPrimitive.Root>
</template>
