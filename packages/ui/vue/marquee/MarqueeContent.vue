<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Marquee as MarqueePrimitive } from '@hamur/ui-vue/marquee'
import { marqueeContentClassName } from '../../styles/marquee.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MarqueePrimitive.Content
    data-slot="marquee-content"
    :class="cn(marqueeContentClassName, props.class)"
  >
    <slot />
  </MarqueePrimitive.Content>
</template>
