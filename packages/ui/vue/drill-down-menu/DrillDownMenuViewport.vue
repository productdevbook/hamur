<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DrillDownMenu as DrillDownMenuPrimitive } from '@hamur/ui-vue/drill-down-menu'
import { drillDownMenuViewportClassName } from '../../styles/drill-down-menu.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DrillDownMenuPrimitive.Viewport
    data-slot="drill-down-menu-viewport"
    :class="cn(drillDownMenuViewportClassName, props.class)"
  >
    <slot />
  </DrillDownMenuPrimitive.Viewport>
</template>
