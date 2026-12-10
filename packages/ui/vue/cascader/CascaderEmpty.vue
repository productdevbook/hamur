<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Cascader as CascaderPrimitive } from '@hamur/ui-vue/cascader'
import { cascaderEmptyClassName } from '../../styles/cascader.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CascaderPrimitive.Empty
    data-slot="cascader-empty"
    :class="cn(cascaderEmptyClassName, props.class)"
  >
    <slot />
  </CascaderPrimitive.Empty>
</template>
