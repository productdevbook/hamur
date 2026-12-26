<script setup lang="ts">
import { SwipeActions as SwipeActionsPrimitive } from '@hamur/ui-vue/swipe-actions'
import { swipeActionsActionsClassName } from '../../styles/swipe-actions.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SwipeActionsPrimitive.Actions
    data-slot="swipe-actions-actions"
    :class="cn(swipeActionsActionsClassName, props.class)"
  >
    <slot />
  </SwipeActionsPrimitive.Actions>
</template>
