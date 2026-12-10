<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Cascader as CascaderPrimitive } from '@hamur/ui-vue/cascader'
import { cascaderLabelClassName } from '../../styles/cascader.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CascaderPrimitive.Label
    data-slot="cascader-label"
    :class="cn(cascaderLabelClassName, props.class)"
  >
    <slot />
  </CascaderPrimitive.Label>
</template>
