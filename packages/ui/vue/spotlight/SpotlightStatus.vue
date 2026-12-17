<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Spotlight as SpotlightPrimitive } from '@hamur/ui-vue/spotlight'
import { spotlightStatusClassName } from '../../styles/spotlight.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SpotlightPrimitive.Status
    data-slot="spotlight-status"
    :class="cn(spotlightStatusClassName, props.class)"
  >
    <slot />
  </SpotlightPrimitive.Status>
</template>
