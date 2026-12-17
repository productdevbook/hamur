<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Spotlight as SpotlightPrimitive } from '@hamur/ui-vue/spotlight'
import { spotlightListClassName } from '../../styles/spotlight.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SpotlightPrimitive.List
    data-slot="spotlight-list"
    :class="cn(spotlightListClassName, props.class)"
  >
    <slot />
  </SpotlightPrimitive.List>
</template>
