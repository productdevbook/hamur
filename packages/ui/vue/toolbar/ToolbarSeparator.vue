<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Toolbar as ToolbarPrimitive } from '@hamur/ui-vue/toolbar'
import { toolbarSeparatorClassName } from '../../styles/toolbar.ts'
import { cn } from '../../styles/utils.ts'

// Base UI gives the separator the opposite orientation of the bar.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ToolbarPrimitive.Separator
    data-slot="toolbar-separator"
    :class="cn(toolbarSeparatorClassName, props.class)"
  />
</template>
