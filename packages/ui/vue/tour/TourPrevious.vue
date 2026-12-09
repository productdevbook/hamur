<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { Tour as TourPrimitive } from '@hamur/ui-vue/tour'
import { tourButtonClassName } from '../../styles/tour.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  }>(),
  { variant: 'outline', size: 'default' },
)
</script>

<template>
  <TourPrimitive.Previous
    data-slot="tour-previous"
    :class="cn(buttonVariants({ variant, size }), tourButtonClassName, props.class)"
  >
    <template v-if="$slots.default" #default="state">
      <slot v-bind="state" />
    </template>
  </TourPrimitive.Previous>
</template>
