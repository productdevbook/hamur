<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Cascader as CascaderPrimitive } from '@hamur/ui-vue/cascader'
import { cascaderTriggerClassName } from '../../styles/cascader.ts'
import { cn } from '../../styles/utils.ts'
import CascaderIcon from './CascaderIcon.vue'

const props = withDefaults(
  defineProps<{ class?: HTMLAttributes['class']; size?: 'sm' | 'default' }>(),
  { size: 'default' },
)
</script>

<template>
  <CascaderPrimitive.Trigger
    data-slot="cascader-trigger"
    :data-size="size"
    :class="cn(cascaderTriggerClassName, props.class)"
  >
    <slot />
    <CascaderIcon />
  </CascaderPrimitive.Trigger>
</template>
