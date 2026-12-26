<script setup lang="ts">
import { SwipeActions as SwipeActionsPrimitive } from '@hamur/ui-vue/swipe-actions'
import { swipeActionsClassName } from '../../styles/swipe-actions.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SwipeActionsPrimitive.Root
    data-slot="swipe-actions"
    :class="cn(swipeActionsClassName, props.class)"
  >
    <slot />
  </SwipeActionsPrimitive.Root>
</template>
