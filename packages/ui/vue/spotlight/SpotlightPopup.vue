<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Spotlight as SpotlightPrimitive } from '@hamur/ui-vue/spotlight'
import { spotlightPopupClassName } from '../../styles/spotlight.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SpotlightPrimitive.Popup
    data-slot="spotlight-popup"
    :class="cn(spotlightPopupClassName, props.class)"
  >
    <slot />
  </SpotlightPrimitive.Popup>
</template>
