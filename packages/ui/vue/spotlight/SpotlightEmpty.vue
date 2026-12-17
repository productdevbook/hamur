<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Spotlight as SpotlightPrimitive } from '@hamur/ui-vue/spotlight'
import { spotlightEmptyClassName } from '../../styles/spotlight.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SpotlightPrimitive.Empty
    data-slot="spotlight-empty"
    :class="cn(spotlightEmptyClassName, props.class)"
  >
    <slot />
  </SpotlightPrimitive.Empty>
</template>
