<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AgentAvatar as AgentAvatarPrimitive } from '@hamur/ui-vue/agent-avatar'
import { agentAvatarFaceClassName } from '../../styles/agent-avatar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AgentAvatarPrimitive.Face
    data-slot="agent-avatar-face"
    :class="cn(agentAvatarFaceClassName, props.class)"
  />
</template>
