'use client'

import { AgentAvatar as AgentAvatarPrimitive } from '@hamur/ui-react/agent-avatar'
import { agentAvatarClassName, agentAvatarFaceClassName } from '../styles/agent-avatar.ts'
import { cn } from '../styles/utils.ts'

function AgentAvatar({ className, ...props }: AgentAvatarPrimitive.Root.Props) {
  return (
    <AgentAvatarPrimitive.Root
      data-slot="agent-avatar"
      className={cn(agentAvatarClassName, className)}
      {...props}
    />
  )
}

function AgentAvatarFace({ className, ...props }: AgentAvatarPrimitive.Face.Props) {
  return (
    <AgentAvatarPrimitive.Face
      data-slot="agent-avatar-face"
      className={cn(agentAvatarFaceClassName, className)}
      {...props}
    />
  )
}

export { AgentAvatar, AgentAvatarFace }
