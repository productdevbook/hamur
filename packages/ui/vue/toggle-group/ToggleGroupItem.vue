<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { inject } from 'vue'
import { Toggle as TogglePrimitive } from '@hamur/ui-vue/toggle'
import { toggleGroupItemClassName } from '../../styles/toggle-group.ts'
import { cn } from '../../styles/utils.ts'
import { toggleVariants } from '../toggle'

type ToggleVariants = VariantProps<typeof toggleVariants>

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: ToggleVariants['variant']
    size?: ToggleVariants['size']
  }>(),
  { variant: 'default', size: 'default' },
)

// The props of the enclosing ToggleGroup (ToggleGroup.vue).
const context = inject<ToggleVariants & { spacing?: number }>('toggleGroup', {
  variant: 'default',
  size: 'default',
  spacing: 2,
})
</script>

<template>
  <TogglePrimitive
    data-slot="toggle-group-item"
    :data-variant="context.variant || variant"
    :data-size="context.size || size"
    :data-spacing="context.spacing"
    :class="
      cn(
        toggleGroupItemClassName,
        toggleVariants({ variant: context.variant || variant, size: context.size || size }),
        props.class,
      )
    "
  >
    <slot />
  </TogglePrimitive>
</template>
