'use client'
import * as React from 'react'
import { MARQUEE_ANIMATION_NAME, MARQUEE_CSS } from '@hamur/ui-core'
import type {
  MarqueeLabels,
  MarqueeOrientation,
  MarqueePlayingChangeReason,
  MarqueeRootActions,
} from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { marqueePrimitive, marqueeTags } from '@hamur/ui-dom/marquee'
import type { MarqueeApi } from '@hamur/ui-dom/marquee'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import { useCSPContext } from '../../internals/csp-context/CSPContext'
import { useDirection } from '../../internals/direction-context/DirectionContext'
import type { BaseUIComponentProps } from '../../internals/types'
import {
  createParts,
  detachedInstance,
  instanceContext,
  memo,
  useSelect,
} from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'

const selectSnapshot = (state: { snapshot: unknown }) => state.snapshot
const selectPlaying = (state: { playing: unknown }) => state.playing

/** The keyframes as the Root's first child; the controller syncs after every commit. */
const marqueeRoot: RootCapability = (instance, _options, props) => {
  const { nonce, disableStyleElements } = useCSPContext()
  const snapshot = useSelect(instance, selectSnapshot)
  const playing = useSelect(instance, selectPlaying)
  return {
    props: {
      ...props,
      children: (
        <React.Fragment>
          {!disableStyleElements && (
            <style nonce={nonce} href={MARQUEE_ANIMATION_NAME} precedence="base-ui:low">
              {MARQUEE_CSS}
            </style>
          )}
          {props.children as React.ReactNode}
        </React.Fragment>
      ),
    },
    commit: () => (instance.api as unknown as MarqueeApi).sync(),
    deps: [props, snapshot, playing],
  }
}

export const marqueeParts = createParts(marqueePrimitive, marqueeTags, marqueeRoot)

const RootContext = instanceContext(marqueePrimitive)

// The instance of parts rendered outside a Root: no state, and they warn.
const outside = memo((primitive: typeof marqueePrimitive): AnyInstance => {
  const instance = detachedInstance(primitive)
  instance.update({ outside: true } as never)
  return instance as AnyInstance
})

/** The Root's instance, or outside one the instance whose parts show nothing and warn. */
export const useMarqueeInstance = () => React.useContext(RootContext) ?? outside(marqueePrimitive)

const Root = marqueeParts.Root as unknown as React.FC<
  MarqueeRoot.Props & { renderer: { rtl: boolean } }
>
const LTR = { rtl: false }
const RTL = { rtl: true }

/**
 * Groups all parts of the marquee: content that scrolls on its own, in a loop, with a control
 * that stops it. Renders a `<div>` element.
 *
 * Documentation: [Base UI Marquee](https://base-ui.com/react/components/marquee)
 */
export function MarqueeRoot(componentProps: MarqueeRoot.Props) {
  return <Root {...componentProps} renderer={useDirection() === 'rtl' ? RTL : LTR} />
}

export interface MarqueeRootState {
  /**
   * Whether the motion is on.
   */
  playing: boolean
  /**
   * Whether the motion is on but held by hover or a touch press.
   */
  paused: boolean
  /**
   * The motion axis.
   */
  orientation: MarqueeOrientation
  /**
   * Whether the content moves toward the inline end (or the block end).
   */
  reverse: boolean
  /**
   * Whether the content does not fit in the Viewport.
   */
  overflowing: boolean
  /**
   * Whether a finite `loopCount` has run.
   */
  completed: boolean
  /**
   * Whether the user asks for reduced motion.
   */
  reducedMotion: boolean
}

export type MarqueeRootPlayingChangeEventReason = MarqueePlayingChangeReason
export type MarqueeRootPlayingChangeEventDetails =
  BaseUIChangeEventDetails<MarqueeRoot.PlayingChangeEventReason>

export interface MarqueeRootProps extends BaseUIComponentProps<'div', MarqueeRootState> {
  /**
   * Whether the motion is on. To render an uncontrolled marquee, use `defaultPlaying` instead.
   */
  playing?: boolean | undefined
  /**
   * Whether the motion is on when the component is initially rendered. Under
   * `prefers-reduced-motion: reduce` it starts off.
   * @default true
   */
  defaultPlaying?: boolean | undefined
  /**
   * Event handler called when the motion starts or stops.
   */
  onPlayingChange?:
    | ((playing: boolean, eventDetails: MarqueeRoot.PlayingChangeEventDetails) => void)
    | undefined
  /**
   * The motion axis.
   * @default 'horizontal'
   */
  orientation?: MarqueeOrientation | undefined
  /**
   * Whether the content moves toward the inline end (or the block end) instead of the start.
   * @default false
   */
  reverse?: boolean | undefined
  /**
   * The speed of the motion, in CSS pixels per second.
   * @default 50
   */
  speed?: number | undefined
  /**
   * The passes before the motion ends; `Infinity` loops forever and `0` stays still.
   * @default Infinity
   */
  loopCount?: number | undefined
  /**
   * Event handler called after each pass, with the number of passes run.
   */
  onLoopComplete?: ((count: number) => void) | undefined
  /**
   * Event handler called once when a finite `loopCount` has run.
   */
  onComplete?: (() => void) | undefined
  /**
   * Whether the content moves only while it does not fit in the Viewport.
   * @default false
   */
  overflowOnly?: boolean | undefined
  /**
   * The PlayControl's names, in English by default.
   */
  labels?: Partial<MarqueeLabels> | undefined
  /**
   * A ref to imperative actions: `play()`, `pause()` and `restart()`.
   */
  actionsRef?: React.RefObject<MarqueeRoot.Actions | null> | undefined
}

export namespace MarqueeRoot {
  export type State = MarqueeRootState
  export type Props = MarqueeRootProps
  export type PlayingChangeEventReason = MarqueeRootPlayingChangeEventReason
  export type PlayingChangeEventDetails = MarqueeRootPlayingChangeEventDetails
  export type Actions = MarqueeRootActions
  export type Labels = MarqueeLabels
}
