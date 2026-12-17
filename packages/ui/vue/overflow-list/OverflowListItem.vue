<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { OverflowList as OverflowListPrimitive } from '@hamur/ui-vue/overflow-list'
import { overflowListItemClassName } from '../../styles/overflow-list.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <OverflowListPrimitive.Item
    data-slot="overflow-list-item"
    :class="cn(overflowListItemClassName, props.class)"
  >
    <slot />
  </OverflowListPrimitive.Item>
</template>
