<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { FloatingPanel as FloatingPanelPrimitive } from '@hamur/ui-vue/floating-panel'
import { floatingPanelBodyClassName } from '../../styles/floating-panel.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <FloatingPanelPrimitive.Body
    data-slot="floating-panel-body"
    :class="cn(floatingPanelBodyClassName, props.class)"
  >
    <slot />
  </FloatingPanelPrimitive.Body>
</template>
