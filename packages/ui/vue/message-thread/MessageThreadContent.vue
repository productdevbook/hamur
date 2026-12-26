<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MessageThread as MessageThreadPrimitive } from '@hamur/ui-vue/message-thread'
import { messageThreadContentClassName } from '../../styles/message-thread.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MessageThreadPrimitive.Content
    data-slot="message-thread-content"
    :class="cn(messageThreadContentClassName, props.class)"
  >
    <template v-if="$slots.default" #default><slot /></template>
  </MessageThreadPrimitive.Content>
</template>
