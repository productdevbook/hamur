<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Marquee as MarqueePrimitive } from '@hamur/ui-vue/marquee'
import { marqueeViewportClassName } from '../../styles/marquee.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MarqueePrimitive.Viewport
    data-slot="marquee-viewport"
    :class="cn(marqueeViewportClassName, props.class)"
  >
    <slot />
  </MarqueePrimitive.Viewport>
</template>
