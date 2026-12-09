<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Cascader as CascaderPrimitive } from '@hamur/ui-vue/cascader'
import { cascaderPositionerClassName } from '../../styles/cascader.ts'
import { cn } from '../../styles/utils.ts'

const props = withDefaults(
  defineProps<{ class?: HTMLAttributes['class']; sideOffset?: number }>(),
  {
    sideOffset: 4,
  },
)
</script>

<template>
  <CascaderPrimitive.Positioner
    data-slot="cascader-positioner"
    :side-offset="sideOffset"
    :class="cn(cascaderPositionerClassName, props.class)"
  >
    <slot />
  </CascaderPrimitive.Positioner>
</template>
