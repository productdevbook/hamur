<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Popconfirm as PopconfirmPrimitive } from '@hamur/ui-vue/popconfirm'
import { popconfirmArrowClassName } from '../../styles/popconfirm.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <PopconfirmPrimitive.Arrow
    data-slot="popconfirm-arrow"
    :class="cn(popconfirmArrowClassName, props.class)"
  >
    <slot />
  </PopconfirmPrimitive.Arrow>
</template>
