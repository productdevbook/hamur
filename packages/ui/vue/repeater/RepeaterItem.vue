<script setup lang="ts">
import { Repeater as RepeaterPrimitive } from '@hamur/ui-vue/repeater'
import { repeaterItemClassName } from '../../styles/repeater.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <RepeaterPrimitive.Item data-slot="repeater-item" :class="cn(repeaterItemClassName, props.class)">
    <slot />
  </RepeaterPrimitive.Item>
</template>
