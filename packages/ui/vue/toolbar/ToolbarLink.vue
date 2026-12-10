<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { Toolbar as ToolbarPrimitive } from '@hamur/ui-vue/toolbar'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  }>(),
  { variant: 'link', size: 'sm' },
)
</script>

<template>
  <ToolbarPrimitive.Link
    data-slot="toolbar-link"
    :class="cn(buttonVariants({ variant, size, class: props.class }))"
  >
    <slot />
  </ToolbarPrimitive.Link>
</template>
