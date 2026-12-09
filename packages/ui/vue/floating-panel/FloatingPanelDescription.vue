<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { FloatingPanel as FloatingPanelPrimitive } from '@hamur/ui-vue/floating-panel'
import { floatingPanelDescriptionClassName } from '../../styles/floating-panel.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <FloatingPanelPrimitive.Description
    data-slot="floating-panel-description"
    :class="cn(floatingPanelDescriptionClassName, props.class)"
  >
    <slot />
  </FloatingPanelPrimitive.Description>
</template>
