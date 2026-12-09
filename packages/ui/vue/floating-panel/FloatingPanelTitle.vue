<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { FloatingPanel as FloatingPanelPrimitive } from '@hamur/ui-vue/floating-panel'
import { floatingPanelTitleClassName } from '../../styles/floating-panel.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <FloatingPanelPrimitive.Title
    data-slot="floating-panel-title"
    :class="cn(floatingPanelTitleClassName, props.class)"
  >
    <slot />
  </FloatingPanelPrimitive.Title>
</template>
