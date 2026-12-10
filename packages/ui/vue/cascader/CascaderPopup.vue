<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Cascader as CascaderPrimitive } from '@hamur/ui-vue/cascader'
import { cascaderPopupClassName } from '../../styles/cascader.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CascaderPrimitive.Popup
    data-slot="cascader-popup"
    :class="cn(cascaderPopupClassName, props.class)"
  >
    <slot />
  </CascaderPrimitive.Popup>
</template>
