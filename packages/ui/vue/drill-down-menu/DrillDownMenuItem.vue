<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DrillDownMenu as DrillDownMenuPrimitive } from '@hamur/ui-vue/drill-down-menu'
import { drillDownMenuItemClassName } from '../../styles/drill-down-menu.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DrillDownMenuPrimitive.Item
    data-slot="drill-down-menu-level-item"
    :class="cn(drillDownMenuItemClassName, props.class)"
  >
    <slot />
  </DrillDownMenuPrimitive.Item>
</template>
