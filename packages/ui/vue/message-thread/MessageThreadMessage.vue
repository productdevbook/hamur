<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MessageThread as MessageThreadPrimitive } from '@hamur/ui-vue/message-thread'
import { messageThreadMessageClassName } from '../../styles/message-thread.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ messageId: string; class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MessageThreadPrimitive.Message
    :messageId="props.messageId"
    data-slot="message-thread-message"
    :class="cn(messageThreadMessageClassName, props.class)"
  >
    <template v-if="$slots.default" #default><slot /></template>
  </MessageThreadPrimitive.Message>
</template>
