'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { agentAvatarParts } from '../root/AgentAvatarRoot'
import type { AgentAvatarRootState } from '../root/AgentAvatarRoot'

/**
 * The canvas the face is drawn on, hidden from assistive technology. CSS sizes it, and its
 * colour is `--agent-avatar-color` or the CSS `color`. Optional: anything else in the Root can
 * read `data-state` and `data-motion`.
 * Renders a `<canvas>` element.
 */
export const AgentAvatarFace = agentAvatarParts.Face as React.FC<AgentAvatarFace.Props>

export interface AgentAvatarFaceState extends AgentAvatarRootState {}

export interface AgentAvatarFaceProps extends BaseUIComponentProps<
  'canvas',
  AgentAvatarFaceState
> {}

export namespace AgentAvatarFace {
  export type State = AgentAvatarFaceState
  export type Props = AgentAvatarFaceProps
}
