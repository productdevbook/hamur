<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Spotlight as SpotlightPrimitive } from '@hamur/ui-vue/spotlight'
import { spotlightInputClassName } from '../../styles/spotlight.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SpotlightPrimitive.Input
    data-slot="spotlight-input"
    :class="cn(spotlightInputClassName, props.class)"
  />
</template>
