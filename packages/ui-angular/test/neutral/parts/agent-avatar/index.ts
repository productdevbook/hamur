import { AgentAvatarFace, AgentAvatarRoot } from '../../../../src/agent-avatar'
import type { PartDef } from '../../renderer'

export const AgentAvatar = {
  Root: { kind: 'part', directive: AgentAvatarRoot, tag: 'div', outputs: {} } satisfies PartDef,
  Face: { kind: 'part', directive: AgentAvatarFace, tag: 'canvas', outputs: {} } satisfies PartDef,
}
