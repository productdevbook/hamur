<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Cascader as CascaderPrimitive } from '@hamur/ui-vue/cascader'
import { cascaderStatusClassName } from '../../styles/cascader.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CascaderPrimitive.Status
    data-slot="cascader-status"
    :class="cn(cascaderStatusClassName, props.class)"
  >
    <slot />
  </CascaderPrimitive.Status>
</template>
