<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MessageThread as MessageThreadPrimitive } from '@hamur/ui-vue/message-thread'
import { messageThreadDateSeparatorClassName } from '../../styles/message-thread.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ date: Date | number; class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MessageThreadPrimitive.DateSeparator
    :date="props.date"
    data-slot="message-thread-date-separator"
    :class="cn(messageThreadDateSeparatorClassName, props.class)"
  >
    <template v-if="$slots.default" #default><slot /></template>
  </MessageThreadPrimitive.DateSeparator>
</template>
