<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MessageThread as MessageThreadPrimitive } from '@hamur/ui-vue/message-thread'
import { messageThreadClassName } from '../../styles/message-thread.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MessageThreadPrimitive.Root
    data-slot="message-thread"
    :class="cn(messageThreadClassName, props.class)"
  >
    <template v-if="$slots.default" #default><slot /></template>
  </MessageThreadPrimitive.Root>
</template>
