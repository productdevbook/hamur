import type {
  MarqueeLabels,
  MarqueeOrientation,
  MarqueePlayingChangeEventDetails,
  MarqueePlayingChangeReason,
  MarqueeRootActions as CoreMarqueeRootActions,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export interface MarqueeRootState {
  /** Whether the motion is on. */
  playing: boolean
  /** Whether the motion is on but held by hover or a touch press. */
  paused: boolean
  /** The motion axis. */
  orientation: MarqueeOrientation
  /** Whether the content moves toward the inline end (or the block end). */
  reverse: boolean
  /** Whether the content does not fit in the Viewport. */
  overflowing: boolean
  /** Whether a finite `loopCount` has run. */
  completed: boolean
  /** Whether the user asks for reduced motion. */
  reducedMotion: boolean
}

export type MarqueeRootPlayingChangeEventReason = MarqueePlayingChangeReason
export type MarqueeRootPlayingChangeEventDetails = MarqueePlayingChangeEventDetails
export type MarqueeRootActions = CoreMarqueeRootActions
export type MarqueeRootLabels = MarqueeLabels

export interface MarqueeRootProps extends PartProps<MarqueeRootState> {
  /** Whether the motion is on. To render an uncontrolled marquee, use `defaultPlaying` instead. */
  playing?: boolean | undefined
  /**
   * Whether the motion is on when the component is initially rendered. Under
   * `prefers-reduced-motion: reduce` it starts off.
   * @default true
   */
  defaultPlaying?: boolean | undefined
  /** Event handler called when the motion starts or stops. */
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
  /** Event handler called after each pass, with the number of passes run. */
  onLoopComplete?: ((count: number) => void) | undefined
  /** Event handler called once when a finite `loopCount` has run. */
  onComplete?: (() => void) | undefined
  /**
   * Whether the content moves only while it does not fit in the Viewport.
   * @default false
   */
  overflowOnly?: boolean | undefined
  /** The PlayControl's names, in English by default. */
  labels?: Partial<MarqueeLabels> | undefined
  /** A ref to imperative actions: `play()`, `pause()` and `restart()`. */
  actionsRef?: { current: MarqueeRootActions | null } | undefined
}

export interface MarqueePlayControlState extends MarqueeRootState {}

export interface MarqueePlayControlProps extends PartProps<MarqueePlayControlState> {
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface MarqueeViewportState extends MarqueeRootState {}

export interface MarqueeViewportProps extends PartProps<MarqueeViewportState> {}

export interface MarqueeContentState extends MarqueeRootState {}

export interface MarqueeContentProps extends PartProps<MarqueeContentState> {}
