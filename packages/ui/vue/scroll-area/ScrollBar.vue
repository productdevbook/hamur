<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ScrollArea as ScrollAreaPrimitive } from '@hamur/ui-vue/scroll-area'
import { scrollAreaScrollbarClassName, scrollAreaThumbClassName } from '../../styles/scroll-area.ts'
import { cn } from '../../styles/utils.ts'

const props = withDefaults(
  defineProps<{ class?: HTMLAttributes['class']; orientation?: 'vertical' | 'horizontal' }>(),
  { orientation: 'vertical' },
)
</script>

<template>
  <ScrollAreaPrimitive.Scrollbar
    data-slot="scroll-area-scrollbar"
    :data-orientation="orientation"
    :orientation="orientation"
    :class="cn(scrollAreaScrollbarClassName, props.class)"
  >
    <ScrollAreaPrimitive.Thumb data-slot="scroll-area-thumb" :class="scrollAreaThumbClassName" />
  </ScrollAreaPrimitive.Scrollbar>
</template>
