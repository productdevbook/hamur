<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Spotlight as SpotlightPrimitive } from '@hamur/ui-vue/spotlight'
import { spotlightViewportClassName } from '../../styles/spotlight.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SpotlightPrimitive.Viewport
    data-slot="spotlight-viewport"
    :class="cn(spotlightViewportClassName, props.class)"
  >
    <slot />
  </SpotlightPrimitive.Viewport>
</template>
