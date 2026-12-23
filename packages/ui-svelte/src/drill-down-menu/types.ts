import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements'
import type {
  DrillDownMenuActivationDirection,
  DrillDownMenuLabels,
  DrillDownMenuPathChangeEventDetails,
  DrillDownMenuPosition,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export type DrillDownMenuRootChangeEventDetails = DrillDownMenuPathChangeEventDetails
export type DrillDownMenuRootChangeEventReason = DrillDownMenuPathChangeEventDetails['reason']

export interface DrillDownMenuRootState {
  /** The direction of the last change of Level. */
  activationDirection: DrillDownMenuActivationDirection
  /** The number of open Levels below the root. */
  depth: number
}

export interface DrillDownMenuRootProps extends PartProps<DrillDownMenuRootState> {
  /**
   * The values of the open Levels below the root, the last one shown. An empty array shows the
   * root. Use when controlled.
   */
  path?: string[] | undefined
  /**
   * The open Levels when the menu is first rendered, to start at the current page.
   * Use when uncontrolled.
   * @default []
   */
  defaultPath?: string[] | undefined
  /**
   * Event handler called before another Level is shown. `eventDetails.cancel()` keeps the Level.
   */
  onPathChange?:
    | ((path: string[], eventDetails: DrillDownMenuRootChangeEventDetails) => void)
    | undefined
  /**
   * Whether Up, Down, Home and End move focus between the rows of the Level, the arrow toward the
   * end opens the focused Trigger and the arrow toward the start goes back.
   * @default true
   */
  navigationKeys?: boolean | undefined
  /** The texts of the menu: `back`, the name of a Back with no text of its own ("Back"). */
  labels?: Partial<DrillDownMenuLabels> | undefined
  /** Event handler called once the slide to another Level has finished. */
  onPathChangeComplete?: ((path: string[]) => void) | undefined
}

export interface DrillDownMenuViewportState {}

export interface DrillDownMenuViewportProps extends PartProps<DrillDownMenuViewportState> {}

export interface DrillDownMenuLevelState {
  /** Where the Level sits: shown, earlier in `path`, or not in it. */
  position: DrillDownMenuPosition
}

export interface DrillDownMenuLevelProps extends PartProps<DrillDownMenuLevelState> {
  /** The id a Trigger and `path` name the Level by. The root Level has none. */
  value?: string | undefined
}

export interface DrillDownMenuBackState {}

export interface DrillDownMenuBackProps
  extends PartProps<DrillDownMenuBackState>, Omit<HTMLButtonAttributes, keyof PartProps> {
  /**
   * Whether the component renders a native `<button>` element when replacing it via the
   * `render` prop.
   * @default true
   */
  nativeButton?: boolean | undefined
  [attribute: string]: unknown
}

export interface DrillDownMenuTitleState {}

export interface DrillDownMenuTitleProps extends PartProps<DrillDownMenuTitleState> {}

export interface DrillDownMenuListState {}

export interface DrillDownMenuListProps extends PartProps<DrillDownMenuListState> {}

export interface DrillDownMenuItemState {}

export interface DrillDownMenuItemProps extends PartProps<DrillDownMenuItemState> {}

export interface DrillDownMenuLinkState {
  /** Whether the link is the current page. */
  active: boolean
}

export interface DrillDownMenuLinkProps
  extends PartProps<DrillDownMenuLinkState>, Omit<HTMLAnchorAttributes, keyof PartProps> {
  /**
   * Whether the link is the current page: it gets `aria-current="page"` and `data-active`.
   * @default false
   */
  active?: boolean | undefined
  [attribute: string]: unknown
}

export interface DrillDownMenuTriggerState {
  /** Whether its Level is in `path`. */
  open: boolean
}

export interface DrillDownMenuTriggerProps
  extends PartProps<DrillDownMenuTriggerState>, Omit<HTMLButtonAttributes, keyof PartProps> {
  /** The `value` of the Level it opens. */
  value: string
  /**
   * Whether the component renders a native `<button>` element when replacing it via the
   * `render` prop.
   * @default true
   */
  nativeButton?: boolean | undefined
  [attribute: string]: unknown
}
