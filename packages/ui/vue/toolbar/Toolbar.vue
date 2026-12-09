<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Toolbar as ToolbarPrimitive } from '@hamur/ui-vue/toolbar'
import { toolbarClassName } from '../../styles/toolbar.ts'
import { cn } from '../../styles/utils.ts'

// No shadcn item: one name per Base UI part (BN-331, question 10), styled from base-vega's
// neighbours (styles/toolbar.ts). `orientation` and every Base UI prop fall through.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ToolbarPrimitive.Root data-slot="toolbar" :class="cn(toolbarClassName, props.class)">
    <slot />
  </ToolbarPrimitive.Root>
</template>
