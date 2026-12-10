import { h } from 'vue'
import type { VNode } from 'vue'
import type { AgentAvatarPartState } from '@hamur/ui-core'
import { agentAvatarPrimitive, agentAvatarTags } from '@hamur/ui-dom/agent-avatar'
import { createBareParts } from '../primitive'
import type { Parts } from '../primitive'

export { AGENT_AVATAR_STATES } from '@hamur/ui-core'
export type {
  AgentAvatarLabelOverrides,
  AgentAvatarLabels,
  AgentAvatarLook,
  AgentAvatarMotion,
  AgentAvatarResolvedMotion,
  AgentAvatarState,
} from '@hamur/ui-core'

export interface AgentAvatarRootState extends AgentAvatarPartState {}
export type AgentAvatarFaceState = AgentAvatarRootState

const DATA_ATTRIBUTES = {
  /** The state as given. */
  state: 'data-state',
  /** The motion in use: `full`, `calm` or `still`. */
  motion: 'data-motion',
  /** Present when the avatar only decorates. */
  decorative: 'data-decorative',
} as const

export const AgentAvatarRootDataAttributes = DATA_ATTRIBUTES
export const AgentAvatarFaceDataAttributes = DATA_ATTRIBUTES

const parts: Parts<typeof agentAvatarPrimitive, typeof agentAvatarTags> =
  /* @__PURE__ */ createBareParts(agentAvatarPrimitive, agentAvatarTags, {
    props: {},
    setup: () => ({
      attrs: (attrs) => attrs,
      after: () => [],
      end: (): VNode[] => [h(parts.Status)],
    }),
  })

/**
 * Groups all parts of the avatar: an `img` named by the agent and its state, with a polite
 * status region as its last child. Renders a `<div>` element.
 */
export const AgentAvatarRoot = parts.Root

/**
 * The canvas the face is drawn on, hidden from assistive technology. CSS sizes it, and its
 * colour is `--agent-avatar-color` or the CSS `color`. Optional: anything else in the Root can
 * read `data-state` and `data-motion`.
 * Renders a `<canvas>` element.
 */
export const AgentAvatarFace = parts.Face

export const AgentAvatar = {
  Root: AgentAvatarRoot,
  Face: AgentAvatarFace,
}
