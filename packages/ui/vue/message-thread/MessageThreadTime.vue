<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { MessageThread as MessageThreadPrimitive } from '@hamur/ui-vue/message-thread'
import { messageThreadTimeClassName } from '../../styles/message-thread.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <MessageThreadPrimitive.Time
    data-slot="message-thread-time"
    :class="cn(messageThreadTimeClassName, props.class)"
    ><template v-if="$slots.default" #default><slot /></template
  ></MessageThreadPrimitive.Time>
</template>
