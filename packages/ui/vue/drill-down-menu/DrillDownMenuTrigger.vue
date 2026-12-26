<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DrillDownMenu as DrillDownMenuPrimitive } from '@hamur/ui-vue/drill-down-menu'
import { drillDownMenuTriggerClassName } from '../../styles/drill-down-menu.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class']; value: string }>()
</script>

<template>
  <DrillDownMenuPrimitive.Trigger
    :value="props.value"
    data-slot="drill-down-menu-level-trigger"
    :class="cn(drillDownMenuTriggerClassName, props.class)"
  >
    <slot />
  </DrillDownMenuPrimitive.Trigger>
</template>
