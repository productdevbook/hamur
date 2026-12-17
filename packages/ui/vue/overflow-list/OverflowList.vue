<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { OverflowList as OverflowListPrimitive } from '@hamur/ui-vue/overflow-list'
import { overflowListClassName } from '../../styles/overflow-list.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <OverflowListPrimitive.Root
    data-slot="overflow-list"
    :class="cn(overflowListClassName, props.class)"
  >
    <slot />
  </OverflowListPrimitive.Root>
</template>
