<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DrillDownMenu as DrillDownMenuPrimitive } from '@hamur/ui-vue/drill-down-menu'
import { drillDownMenuLinkClassName } from '../../styles/drill-down-menu.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DrillDownMenuPrimitive.Link
    data-slot="drill-down-menu-level-link"
    :class="cn(drillDownMenuLinkClassName, props.class)"
  >
    <slot />
  </DrillDownMenuPrimitive.Link>
</template>
