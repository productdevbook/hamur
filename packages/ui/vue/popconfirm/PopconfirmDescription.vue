<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Popconfirm as PopconfirmPrimitive } from '@hamur/ui-vue/popconfirm'
import { popconfirmDescriptionClassName } from '../../styles/popconfirm.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <PopconfirmPrimitive.Description
    data-slot="popconfirm-description"
    :class="cn(popconfirmDescriptionClassName, props.class)"
  >
    <slot />
  </PopconfirmPrimitive.Description>
</template>
