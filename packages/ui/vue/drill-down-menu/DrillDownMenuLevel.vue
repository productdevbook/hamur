<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DrillDownMenu as DrillDownMenuPrimitive } from '@hamur/ui-vue/drill-down-menu'
import { drillDownMenuLevelClassName } from '../../styles/drill-down-menu.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DrillDownMenuPrimitive.Level
    data-slot="drill-down-menu-level"
    :class="cn(drillDownMenuLevelClassName, props.class)"
  >
    <slot />
  </DrillDownMenuPrimitive.Level>
</template>
