<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Spotlight as SpotlightPrimitive } from '@hamur/ui-vue/spotlight'
import { spotlightGroupClassName } from '../../styles/spotlight.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SpotlightPrimitive.Group
    data-slot="spotlight-group"
    :class="cn(spotlightGroupClassName, props.class)"
  >
    <slot />
  </SpotlightPrimitive.Group>
</template>
