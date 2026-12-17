<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Popconfirm as PopconfirmPrimitive } from '@hamur/ui-vue/popconfirm'
import { popoverContentPositionerClassName } from '../../styles/popover.ts'
import { cn } from '../../styles/utils.ts'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    align?: 'start' | 'center' | 'end'
    sideOffset?: number
  }>(),
  { align: 'center', sideOffset: 8 },
)
</script>

<template>
  <PopconfirmPrimitive.Positioner
    data-slot="popconfirm-positioner"
    :align="align"
    :side-offset="sideOffset"
    :class="cn(popoverContentPositionerClassName, props.class)"
  >
    <slot />
  </PopconfirmPrimitive.Positioner>
</template>
