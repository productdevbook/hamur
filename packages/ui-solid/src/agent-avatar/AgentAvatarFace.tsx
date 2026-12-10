import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { agentAvatarParts } from './AgentAvatarRoot'
import type { AgentAvatarRootState } from './AgentAvatarRoot'

/**
 * The canvas the face is drawn on, hidden from assistive technology. CSS sizes it, and its
 * colour is `--agent-avatar-color` or the CSS `color`. Optional: anything else in the Root can
 * read `data-state` and `data-motion`.
 * Renders a `<canvas>` element.
 */
export function AgentAvatarFace(props: AgentAvatarFaceProps): JSX.Element {
  return createComponent(agentAvatarParts.Face, props as never)
}

export interface AgentAvatarFaceState extends AgentAvatarRootState {}

export interface AgentAvatarFaceProps
  extends
    PartProps<AgentAvatarFaceState>,
    Omit<JSX.HTMLAttributes<HTMLCanvasElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace AgentAvatarFace {
  export type State = AgentAvatarFaceState
  export type Props = AgentAvatarFaceProps
}
