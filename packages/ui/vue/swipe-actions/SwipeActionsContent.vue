<script setup lang="ts">
import { SwipeActions as SwipeActionsPrimitive } from '@hamur/ui-vue/swipe-actions'
import { swipeActionsContentClassName } from '../../styles/swipe-actions.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SwipeActionsPrimitive.Content
    data-slot="swipe-actions-content"
    :class="cn(swipeActionsContentClassName, props.class)"
  >
    <slot />
  </SwipeActionsPrimitive.Content>
</template>
