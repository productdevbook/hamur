<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    AgentAvatar as AgentAvatarPrimitive,
    type AgentAvatarRootProps,
  } from '@hamur/ui-svelte/agent-avatar'
  import { agentAvatarClassName } from '../../styles/agent-avatar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AgentAvatarRootProps & { class?: ClassValue } = $props()
</script>

<AgentAvatarPrimitive.Root
  bind:ref
  data-slot="agent-avatar"
  class={cn(agentAvatarClassName, className)}
  {...restProps}
/>
