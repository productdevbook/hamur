<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MessageThread as MessageThreadPrimitive } from '@hamur/ui-vue/message-thread'
import { messageThreadBranchCountClassName } from '../../styles/message-thread.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MessageThreadPrimitive.BranchCount
    data-slot="message-thread-branch-count"
    :class="cn(messageThreadBranchCountClassName, props.class)"
  >
    <template v-if="$slots.default" #default><slot /></template>
  </MessageThreadPrimitive.BranchCount>
</template>
