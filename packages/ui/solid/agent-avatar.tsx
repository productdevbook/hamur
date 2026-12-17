import { omit } from 'solid-js'
import { AgentAvatar as AgentAvatarPrimitive } from '@hamur/ui-solid/agent-avatar'
import type { AgentAvatarFaceProps, AgentAvatarRootProps } from '@hamur/ui-solid/agent-avatar'
import { agentAvatarClassName, agentAvatarFaceClassName } from '../styles/agent-avatar.ts'
import { cn } from '../styles/utils.ts'

function AgentAvatar(props: AgentAvatarRootProps) {
  const rest = omit(props, 'class')
  return (
    <AgentAvatarPrimitive.Root
      data-slot="agent-avatar"
      class={cn(agentAvatarClassName, props.class)}
      {...rest}
    />
  )
}

function AgentAvatarFace(props: AgentAvatarFaceProps) {
  const rest = omit(props, 'class')
  return (
    <AgentAvatarPrimitive.Face
      data-slot="agent-avatar-face"
      class={cn(agentAvatarFaceClassName, props.class)}
      {...rest}
    />
  )
}

export { AgentAvatar, AgentAvatarFace }
