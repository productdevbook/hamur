<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Cascader as CascaderPrimitive } from '@hamur/ui-vue/cascader'
import { cascaderArrowClassName } from '../../styles/cascader.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CascaderPrimitive.Arrow
    data-slot="cascader-arrow"
    :class="cn(cascaderArrowClassName, props.class)"
  >
    <slot />
  </CascaderPrimitive.Arrow>
</template>
