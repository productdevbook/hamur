<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ScrollArea as ScrollAreaPrimitive } from '@hamur/ui-vue/scroll-area'
import { scrollAreaClassName, scrollAreaViewportClassName } from '../../styles/scroll-area.ts'
import { cn } from '../../styles/utils.ts'
import ScrollBar from './ScrollBar.vue'

// The root renders the viewport around its slot, a vertical scrollbar and the corner, as in
// base-vega; a horizontal `ScrollBar` is added in the slot.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ScrollAreaPrimitive.Root data-slot="scroll-area" :class="cn(scrollAreaClassName, props.class)">
    <ScrollAreaPrimitive.Viewport
      data-slot="scroll-area-viewport"
      :class="scrollAreaViewportClassName"
    >
      <slot />
    </ScrollAreaPrimitive.Viewport>
    <ScrollBar />
    <ScrollAreaPrimitive.Corner />
  </ScrollAreaPrimitive.Root>
</template>
