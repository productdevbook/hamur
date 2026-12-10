<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Marquee as MarqueePrimitive } from '@hamur/ui-vue/marquee'
import { marqueeClassName } from '../../styles/marquee.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MarqueePrimitive.Root data-slot="marquee" :class="cn(marqueeClassName, props.class)">
    <slot />
  </MarqueePrimitive.Root>
</template>
