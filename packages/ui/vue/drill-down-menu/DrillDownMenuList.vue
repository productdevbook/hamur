<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DrillDownMenu as DrillDownMenuPrimitive } from '@hamur/ui-vue/drill-down-menu'
import { drillDownMenuListClassName } from '../../styles/drill-down-menu.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DrillDownMenuPrimitive.List
    data-slot="drill-down-menu-level-list"
    :class="cn(drillDownMenuListClassName, props.class)"
  >
    <slot />
  </DrillDownMenuPrimitive.List>
</template>
