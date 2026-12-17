<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Spotlight as SpotlightPrimitive } from '@hamur/ui-vue/spotlight'
import { spotlightGroupLabelClassName } from '../../styles/spotlight.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SpotlightPrimitive.GroupLabel
    data-slot="spotlight-group-label"
    :class="cn(spotlightGroupLabelClassName, props.class)"
  >
    <slot />
  </SpotlightPrimitive.GroupLabel>
</template>
