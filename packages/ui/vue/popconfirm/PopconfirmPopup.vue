<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Popconfirm as PopconfirmPrimitive } from '@hamur/ui-vue/popconfirm'
import { popconfirmPopupClassName } from '../../styles/popconfirm.ts'
import { popoverContentClassName } from '../../styles/popover.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <PopconfirmPrimitive.Popup
    v-slot="slotProps"
    data-slot="popconfirm-popup"
    :class="cn(popoverContentClassName, popconfirmPopupClassName, props.class)"
  >
    <slot v-bind="slotProps" />
  </PopconfirmPrimitive.Popup>
</template>
