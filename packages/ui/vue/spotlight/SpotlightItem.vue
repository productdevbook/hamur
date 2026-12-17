<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Spotlight as SpotlightPrimitive } from '@hamur/ui-vue/spotlight'
import { spotlightItemClassName } from '../../styles/spotlight.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SpotlightPrimitive.Item
    data-slot="spotlight-item"
    :class="cn(spotlightItemClassName, props.class)"
  >
    <slot />
  </SpotlightPrimitive.Item>
</template>
