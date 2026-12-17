<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Spotlight as SpotlightPrimitive } from '@hamur/ui-vue/spotlight'
import { spotlightDescriptionClassName } from '../../styles/spotlight.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SpotlightPrimitive.Description
    data-slot="spotlight-description"
    :class="cn(spotlightDescriptionClassName, props.class)"
  >
    <slot />
  </SpotlightPrimitive.Description>
</template>
