<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Cascader as CascaderPrimitive } from '@hamur/ui-vue/cascader'
import { cascaderBackdropClassName } from '../../styles/cascader.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CascaderPrimitive.Backdrop
    data-slot="cascader-backdrop"
    :class="cn(cascaderBackdropClassName, props.class)"
  >
    <slot />
  </CascaderPrimitive.Backdrop>
</template>
