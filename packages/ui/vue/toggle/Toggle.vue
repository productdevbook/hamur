<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { Toggle as TogglePrimitive } from '@hamur/ui-vue/toggle'
import { cn } from '../../styles/utils.ts'
import { toggleVariants } from '.'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: VariantProps<typeof toggleVariants>['variant']
    size?: VariantProps<typeof toggleVariants>['size']
  }>(),
  { variant: 'default', size: 'default' },
)
</script>

<template>
  <TogglePrimitive
    data-slot="toggle"
    :class="cn(toggleVariants({ variant, size, className: props.class }))"
  >
    <slot />
  </TogglePrimitive>
</template>
