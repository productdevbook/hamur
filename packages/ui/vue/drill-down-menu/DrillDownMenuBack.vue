<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DrillDownMenu as DrillDownMenuPrimitive } from '@hamur/ui-vue/drill-down-menu'
import { drillDownMenuBackClassName } from '../../styles/drill-down-menu.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DrillDownMenuPrimitive.Back
    data-slot="drill-down-menu-level-back"
    :class="cn(drillDownMenuBackClassName, props.class)"
  >
    <slot />
  </DrillDownMenuPrimitive.Back>
</template>
