<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { VariantProps } from 'class-variance-authority'
import { ZoomableView as ZoomableViewPrimitive } from '@hamur/ui-vue/zoomable-view'
import { zoomableViewPanClassName } from '../../styles/zoomable-view.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

type ButtonVariants = VariantProps<typeof buttonVariants>

const props = withDefaults(
  defineProps<{
    direction: 'left' | 'right' | 'up' | 'down'
    class?: HTMLAttributes['class']
    variant?: ButtonVariants['variant']
    size?: ButtonVariants['size']
  }>(),
  { variant: 'outline', size: 'icon-sm' },
)
</script>

<template>
  <ZoomableViewPrimitive.Pan
    :direction="props.direction"
    data-slot="zoomable-view-pan"
    :class="
      cn(
        buttonVariants({ variant: props.variant, size: props.size }),
        zoomableViewPanClassName,
        props.class,
      )
    "
  >
    <template v-if="$slots.default" #default><slot /></template>
  </ZoomableViewPrimitive.Pan>
</template>
