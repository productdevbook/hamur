<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { h, useAttrs } from 'vue'
import { cn } from '../../styles/utils.ts'
import { Button, buttonVariants } from '../button'

// The attributes go to the <a>, as React's `...props` go to the `render` element.
defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    isActive?: boolean
    size?: VariantProps<typeof buttonVariants>['size']
  }>(),
  // `undefined`, not Vue's `false` for an absent boolean, so `data-active` is left out unless set.
  { isActive: undefined, size: 'icon' },
)

const attrs = useAttrs()

const link = () =>
  h('a', {
    'aria-current': props.isActive ? 'page' : undefined,
    'data-slot': 'pagination-link',
    'data-active': props.isActive,
    ...attrs,
  })
</script>

<template>
  <Button
    :variant="isActive ? 'outline' : 'ghost'"
    :size="size"
    :class="cn(props.class)"
    :native-button="false"
    data-slot="pagination-link"
    :render="link()"
  >
    <slot />
  </Button>
</template>
