<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { FloatingPanel as FloatingPanelPrimitive } from '@hamur/ui-vue/floating-panel'
import { floatingPanelPopupClassName } from '../../styles/floating-panel.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <FloatingPanelPrimitive.Popup
    data-slot="floating-panel-popup"
    :class="cn(floatingPanelPopupClassName, props.class)"
  >
    <slot />
  </FloatingPanelPrimitive.Popup>
</template>
