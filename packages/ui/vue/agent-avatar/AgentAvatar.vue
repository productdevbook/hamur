<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AgentAvatar as AgentAvatarPrimitive } from '@hamur/ui-vue/agent-avatar'
import { agentAvatarClassName } from '../../styles/agent-avatar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class']; state: string }>()
</script>

<template>
  <AgentAvatarPrimitive.Root
    :state="state"
    data-slot="agent-avatar"
    :class="cn(agentAvatarClassName, props.class)"
  >
    <slot />
  </AgentAvatarPrimitive.Root>
</template>
