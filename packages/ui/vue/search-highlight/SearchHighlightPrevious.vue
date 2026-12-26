<script setup lang="ts">
import { SearchHighlight as SearchHighlightPrimitive } from '@hamur/ui-vue/search-highlight'
import { searchHighlightPreviousClassName } from '../../styles/search-highlight.ts'
import { cn } from '../../styles/utils.ts'
import type { VariantProps } from 'class-variance-authority'
import { buttonVariants } from '../button'
import type { HTMLAttributes } from 'vue'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  }>(),
  { variant: 'outline', size: 'icon-sm' },
)
</script>

<template>
  <SearchHighlightPrimitive.Previous
    data-slot="search-highlight-previous"
    :class="cn(buttonVariants({ variant, size }), searchHighlightPreviousClassName, props.class)"
  >
    <slot />
  </SearchHighlightPrimitive.Previous>
</template>
