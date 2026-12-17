<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Popconfirm as PopconfirmPrimitive } from '@hamur/ui-vue/popconfirm'
import { popconfirmTitleClassName } from '../../styles/popconfirm.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <PopconfirmPrimitive.Title
    data-slot="popconfirm-title"
    :class="cn(popconfirmTitleClassName, props.class)"
  >
    <slot />
  </PopconfirmPrimitive.Title>
</template>
