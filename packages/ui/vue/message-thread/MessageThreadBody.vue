<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MessageThread as MessageThreadPrimitive } from '@hamur/ui-vue/message-thread'
import { messageThreadBodyClassName } from '../../styles/message-thread.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MessageThreadPrimitive.Body
    data-slot="message-thread-body"
    :class="cn(messageThreadBodyClassName, props.class)"
  >
    <template v-if="$slots.default" #default><slot /></template>
  </MessageThreadPrimitive.Body>
</template>
