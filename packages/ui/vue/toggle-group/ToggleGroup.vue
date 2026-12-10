<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { provide } from 'vue'
import { ToggleGroup as ToggleGroupPrimitive } from '@hamur/ui-vue/toggle-group'
import { toggleGroupClassName } from '../../styles/toggle-group.ts'
import { cn } from '../../styles/utils.ts'
import type { toggleVariants } from '../toggle'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: VariantProps<typeof toggleVariants>['variant']
    size?: VariantProps<typeof toggleVariants>['size']
    spacing?: number
    orientation?: 'horizontal' | 'vertical'
  }>(),
  { spacing: 2, orientation: 'horizontal' },
)

// The group's variant, size and spacing reach its items for their classes, as shadcn-vue's
// `provide('toggleGroup')`; it holds the props only, no state.
provide('toggleGroup', props)
</script>

<template>
  <ToggleGroupPrimitive
    data-slot="toggle-group"
    :data-variant="variant"
    :data-size="size"
    :data-spacing="spacing"
    :orientation="orientation"
    :style="{ '--gap': spacing }"
    :class="cn(toggleGroupClassName, props.class)"
  >
    <slot />
  </ToggleGroupPrimitive>
</template>
