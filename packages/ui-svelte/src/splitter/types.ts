import type {
  SplitterChangeEventDetails,
  SplitterChangeReason,
  SplitterOrientation,
  SplitterPrimaryPanel,
  SplitterResizeBehavior,
  SplitterSize,
  SplitterValue,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export type SplitterRootChangeEventReason = SplitterChangeReason
export type SplitterRootChangeEventDetails = SplitterChangeEventDetails

export interface SplitterRootState {
  /** The layout axis. */
  orientation: SplitterOrientation
  /** Whether a Separator is being dragged. */
  dragging: boolean
  /** Whether the Separators are disabled. */
  disabled: boolean
}

export interface SplitterRootActions {
  /** Resizes a panel, by its `value`, to a size in percent or with a unit. */
  resize(panel: string, size: SplitterSize): void
  /** Collapses a collapsible panel to its `collapsedSize`. */
  collapse(panel: string): void
  /** Expands a collapsed panel to its size before collapsing. */
  expand(panel: string): void
  /** Returns to `defaultValue` and the Panels' `defaultSize`. */
  reset(): void
}

export interface SplitterRootProps extends PartProps<SplitterRootState> {
  /**
   * Each Panel's size in percent, keyed by the Panel's `value`. Use when controlled.
   */
  value?: SplitterValue | undefined
  /**
   * Each Panel's size in percent when the component is initially rendered, keyed by the Panel's
   * `value`. Use when uncontrolled.
   */
  defaultValue?: SplitterValue | undefined
  /**
   * Event handler called on every change of the layout, while dragging too.
   * `eventDetails.getSizeInPixels(panel)` gives a panel's size in px.
   */
  onValueChange?:
    | ((value: SplitterValue, eventDetails: SplitterRootChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called when the user finishes a change: a pointer release, a key press, a
   * double-click or an `actionsRef` call.
   */
  onValueCommitted?:
    | ((value: SplitterValue, eventDetails: SplitterRootChangeEventDetails) => void)
    | undefined
  /**
   * The layout axis.
   * @default 'horizontal'
   */
  orientation?: SplitterOrientation | undefined
  /**
   * Whether every Separator is static. `actionsRef` still resizes.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * How far an arrow key moves a Separator: a number in percent, or a string with a unit.
   * @default 1
   */
  step?: SplitterSize | undefined
  /**
   * How far Shift+Arrow, Page Up and Page Down move a Separator, in percent or with a unit.
   * @default 10
   */
  largeStep?: SplitterSize | undefined
  /**
   * The locale used by `Intl.NumberFormat` for the default `aria-valuetext`.
   * Defaults to the user's runtime locale.
   */
  locale?: Intl.LocalesArgument | undefined
  /** A ref to imperative actions: `resize`, `collapse`, `expand` and `reset`. */
  actionsRef?: { current: SplitterRootActions | null } | undefined
}

export interface SplitterPanelState {
  /** The panel's size in percent. */
  size: number
  /** Whether the panel is collapsed to its `collapsedSize`. */
  collapsed: boolean
  /** Whether the panel neither gives nor takes space. */
  disabled: boolean
  /** The layout axis. */
  orientation: SplitterOrientation
}

export interface SplitterPanelProps extends PartProps<SplitterPanelState> {
  /** The panel's key in the Root's `value`. A generated id when omitted. */
  value?: string | undefined
  /**
   * The size when the component is initially rendered: a number in percent or a string with a
   * unit.
   */
  defaultSize?: SplitterSize | undefined
  /**
   * The smallest size: a number in percent or a string with a unit.
   * @default 0
   */
  minSize?: SplitterSize | undefined
  /**
   * The largest size: a number in percent or a string with a unit.
   * @default 100
   */
  maxSize?: SplitterSize | undefined
  /**
   * Whether the panel collapses to its `collapsedSize` below its `minSize`.
   * @default false
   */
  collapsible?: boolean | undefined
  /**
   * The size of the collapsed panel: a number in percent or a string with a unit.
   * @default 0
   */
  collapsedSize?: SplitterSize | undefined
  /**
   * How far above `collapsedSize` a shrinking panel collapses. Half the distance from
   * `collapsedSize` to `minSize` when omitted.
   */
  collapseThreshold?: SplitterSize | undefined
  /**
   * How the panel's size follows a change of the container's size.
   * @default 'preserve-relative-size'
   */
  resizeBehavior?: SplitterResizeBehavior | undefined
  /**
   * Whether the panel neither gives nor takes space when a Separator moves.
   * @default false
   */
  disabled?: boolean | undefined
  id?: string | undefined
}

export interface SplitterSeparatorState {
  /** The line's orientation: `vertical` in a horizontal Root. */
  orientation: SplitterOrientation
  /** Whether this Separator is being dragged. */
  dragging: boolean
  /** Whether the Separator is static. */
  disabled: boolean
  /** Whether the primary panel is at the smallest size it can reach. */
  atMin: boolean
  /** Whether the primary panel is at the largest size it can reach. */
  atMax: boolean
}

export interface SplitterSeparatorProps extends PartProps<SplitterSeparatorState> {
  /**
   * The panel whose size the Separator reports and controls.
   * @default 'before'
   */
  primaryPanel?: SplitterPrimaryPanel | undefined
  /**
   * Whether the Separator is static.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Accepts a function which returns a string value that provides a user-friendly name for the
   * current size of the primary panel, for screen readers.
   */
  getAriaValueText?: ((formattedValue: string, value: number) => string) | undefined
}
