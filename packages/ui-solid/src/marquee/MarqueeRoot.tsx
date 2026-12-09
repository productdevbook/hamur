import {
  createComponent,
  createEffect,
  createMemo,
  onSettled,
  Show,
  untrack,
  useContext,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import { MARQUEE_CSS } from '@hamur/ui-core'
import type {
  MarqueeLabels,
  MarqueeOrientation,
  MarqueePlayingChangeEventDetails,
  MarqueePlayingChangeReason,
  MarqueeRootActions,
} from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { marqueePrimitive, marqueeTags } from '@hamur/ui-dom/marquee'
import type { MarqueeApi } from '@hamur/ui-dom/marquee'
import { useCSPContext } from '../csp-provider'
import { useDirection } from '../direction-provider'
import type { PartProps } from '../internals/Element'
import { createParts, detachedInstance, instanceContext, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'

/** What the controller's `sync` reads: the snapshot, `playing` and the options that shape the motion. */
const selectSyncInputs = (state: any, options: any) => [
  state.snapshot,
  state.playing,
  options.orientation,
  options.reverse,
  options.speed,
  options.loopCount,
  options.overflowOnly,
  options.renderer,
]

/** The controller syncs after every commit of the Root. */
const marqueeRoot: RootCapability = (instance, _options, props) => {
  const inputs = useSelect(instance, selectSyncInputs)
  const commit = () => untrack(() => (instance.api as unknown as MarqueeApi).sync())
  return {
    props,
    after: () => {
      onSettled(commit)
      createEffect(inputs, commit, { defer: true })
      return null
    },
  }
}

/** The renderer's text direction, as a stable object that changes only with the direction. */
const marqueeRenderer = () => {
  const direction = useDirection()
  const renderer = createMemo(() => ({ rtl: direction() === 'rtl' }))
  return () => ({ renderer: renderer() })
}

export const marqueeParts = createParts(marqueePrimitive, marqueeTags, marqueeRoot, marqueeRenderer)

const RootContext = instanceContext(marqueePrimitive)

// The instance of parts rendered outside a Root: no state, and they warn.
let outside: AnyInstance | undefined

/** The Root's instance, or outside one the instance whose parts show nothing and warn. */
export function useMarqueeInstance(): AnyInstance {
  const instance = useContext(RootContext)
  if (instance) return instance
  if (!outside) {
    outside = detachedInstance(marqueePrimitive) as AnyInstance
    outside.update({ outside: true } as never)
  }
  return outside
}

/**
 * Groups all parts of the marquee: content that scrolls on its own, in a loop, with a control
 * that stops it. Renders a `<div>` element.
 *
 * Documentation: [Base UI Marquee](https://base-ui.com/react/components/marquee)
 */
export function MarqueeRoot(props: MarqueeRootProps): JSX.Element {
  const csp = useCSPContext()
  return (
    <>
      <Show when={!csp().disableStyleElements}>
        <style nonce={csp().nonce} innerHTML={MARQUEE_CSS} />
      </Show>
      {createComponent(marqueeParts.Root, props as never)}
    </>
  )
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
export type MarqueeRootPlayingChangeEventDetails = MarqueePlayingChangeEventDetails

export interface MarqueeRootProps
  extends
    PartProps<MarqueeRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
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
    | ((playing: boolean, eventDetails: MarqueeRootPlayingChangeEventDetails) => void)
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
  actionsRef?: { current: MarqueeRootActions | null } | undefined
}

export namespace MarqueeRoot {
  export type State = MarqueeRootState
  export type Props = MarqueeRootProps
  export type PlayingChangeEventReason = MarqueeRootPlayingChangeEventReason
  export type PlayingChangeEventDetails = MarqueeRootPlayingChangeEventDetails
  export type Actions = MarqueeRootActions
  export type Labels = MarqueeLabels
}
