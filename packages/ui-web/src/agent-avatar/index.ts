import { agentAvatarPrimitive, agentAvatarTags } from '@hamur/ui-dom/agent-avatar'
import { defineParts } from '../internals/primitive'
import { ownParts } from '../internals/own-parts'

export { AGENT_AVATAR_STATES } from '@hamur/ui-core'
export type {
  AgentAvatarLabelOverrides,
  AgentAvatarLabels,
  AgentAvatarLook,
  AgentAvatarMotion,
  AgentAvatarResolvedMotion,
  AgentAvatarState,
} from '@hamur/ui-core'

const parts = defineParts(agentAvatarPrimitive, agentAvatarTags, {
  parts: { root: ownParts('agent-avatar', [], ['status']) },
})

/**
 * An animated face for an agent's state: `<hamur-agent-avatar>` and its Face; it adds its status
 * region as its last child.
 */
export const AgentAvatar = {
  Root: parts.Root,
  Face: parts.Face,
}
