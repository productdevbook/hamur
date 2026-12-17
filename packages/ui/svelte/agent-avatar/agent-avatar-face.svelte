<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    AgentAvatar as AgentAvatarPrimitive,
    type AgentAvatarFaceProps,
  } from '@hamur/ui-svelte/agent-avatar'
  import { agentAvatarFaceClassName } from '../../styles/agent-avatar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AgentAvatarFaceProps & { class?: ClassValue } = $props()
</script>

<AgentAvatarPrimitive.Face
  bind:ref
  data-slot="agent-avatar-face"
  class={cn(agentAvatarFaceClassName, className)}
  {...restProps}
/>
