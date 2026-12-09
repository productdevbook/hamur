<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Toolbar as ToolbarPrimitive } from '@hamur/ui-vue/toolbar'
import { toolbarInputClassName } from '../../styles/toolbar.ts'
import { cn } from '../../styles/utils.ts'

// Base UI's toolbar input has no value model: `:value` with `@input`.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ToolbarPrimitive.Input
    data-slot="toolbar-input"
    :class="cn(toolbarInputClassName, props.class)"
  />
</template>
