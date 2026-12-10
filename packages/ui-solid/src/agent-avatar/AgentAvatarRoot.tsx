import { createComponent, merge, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  AgentAvatarLabelOverrides,
  AgentAvatarLook,
  AgentAvatarMotion,
  AgentAvatarPartState,
  AgentAvatarState,
} from '@hamur/ui-core'
import { agentAvatarPrimitive, agentAvatarTags } from '@hamur/ui-dom/agent-avatar'
import type { PartProps } from '../internals/Element'
import { createParts, useRootInstance } from '../internals/primitive'
import { usePartState } from '../internals/triggerText'

export const agentAvatarParts = createParts(agentAvatarPrimitive, agentAvatarTags)

/**
 * Groups all parts of the avatar: an `img` named by the agent and its state, with a polite
 * status region as its last child. Renders a `<div>` element.
 */
export function AgentAvatarRoot(props: AgentAvatarRootProps): JSX.Element {
  return createComponent(
    agentAvatarParts.Root,
    merge(props, {
      get children() {
        const content = props.children
        return untrack(() => [
          typeof content === 'function'
            ? content(
                usePartState(useRootInstance(agentAvatarPrimitive, 'AgentAvatar'), 'root') as never,
              )
            : content,
          createComponent(agentAvatarParts.Status, {}),
        ])
      },
    }) as never,
  )
}

export interface AgentAvatarRootState extends AgentAvatarPartState {}

export interface AgentAvatarRootProps
  extends
    PartProps<AgentAvatarRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * What the agent is doing: `idle`, `listening`, `thinking`, `working`, `speaking`, `done`,
   * `error` or `asleep`. A state of your own draws the face of `idle` and takes its name from
   * `labels`.
   */
  state: AgentAvatarState | (string & {})
  /**
   * The agent's name, said in the accessible name and the announcements. Defaults to
   * `labels.name`, `Agent`.
   */
  name?: string | undefined
  /**
   * The texts, in English by default: one per state, with `{name}` for the name, and `name`.
   * A key that is not a state names a state of your own.
   */
  labels?: AgentAvatarLabelOverrides | undefined
  /**
   * `auto` follows the person's reduced motion setting live, `calm` when it is set; `full` moves
   * as designed, `calm` is slower and keeps the face without the hops, tilts and shakes, `still`
   * draws one frame per state.
   * @default 'auto'
   */
  motion?: AgentAvatarMotion | undefined
  /**
   * Multiplies the pace of the animation, 0 to 4; `0` is `still`.
   * @default 1
   */
  speed?: number | undefined
  /**
   * From 0 to 1: moves the blinks and the phases, so a row of avatars does not move together.
   * Each avatar has its own by default.
   */
  seed?: number | undefined
  /**
   * Where the eyes look, `x` and `y` from -1 to 1. The component adds no listener: wire it to a
   * pointer, a caret or anything else.
   */
  look?: Partial<AgentAvatarLook> | undefined
  /**
   * Whether a state that holds is said in the status region. Turn it off when the page already
   * prints the state.
   * @default true
   */
  announce?: boolean | undefined
  /**
   * The milliseconds a state must hold before it is said; `done` and `error` are said at once.
   * @default 1000
   */
  announceDelay?: number | undefined
  /**
   * Whether the face only decorates a state the page says in text: no role, no name, no
   * status region.
   * @default false
   */
  decorative?: boolean | undefined
}

export namespace AgentAvatarRoot {
  export type State = AgentAvatarRootState
  export type Props = AgentAvatarRootProps
  export type Labels = AgentAvatarLabelOverrides
}
