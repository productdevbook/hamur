<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DrillDownMenu as DrillDownMenuPrimitive } from '@hamur/ui-vue/drill-down-menu'
import { drillDownMenuTitleClassName } from '../../styles/drill-down-menu.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DrillDownMenuPrimitive.Title
    data-slot="drill-down-menu-level-title"
    :class="cn(drillDownMenuTitleClassName, props.class)"
  >
    <slot />
  </DrillDownMenuPrimitive.Title>
</template>
