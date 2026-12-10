<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Toolbar as ToolbarPrimitive } from '@hamur/ui-vue/toolbar'
import { toolbarGroupClassName } from '../../styles/toolbar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ToolbarPrimitive.Group data-slot="toolbar-group" :class="cn(toolbarGroupClassName, props.class)">
    <slot />
  </ToolbarPrimitive.Group>
</template>
