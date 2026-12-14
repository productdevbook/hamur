import type { ChangeEventDetails } from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export interface ImageCompareRootState {
  /** The share in percent of the Before layer that shows. */
  value: number
  /** The axis the divider moves along. */
  orientation: 'horizontal' | 'vertical'
  /** Whether the divider is being dragged. */
  dragging: boolean
  /** Whether the component ignores user interaction. */
  disabled: boolean
}

export type ImageCompareRootChangeEventReason =
  | 'input-change'
  | 'track-press'
  | 'drag'
  | 'keyboard'
  | 'pointer'
  | 'none'

export type ImageCompareRootChangeEventDetails =
  ChangeEventDetails<ImageCompareRootChangeEventReason>

export type ImageCompareRootCommitEventReason = ImageCompareRootChangeEventReason

export interface ImageCompareRootCommitEventDetails {
  reason: ImageCompareRootCommitEventReason
  event: Event
}

export interface ImageCompareRootProps extends PartProps<ImageCompareRootState> {
  /**
   * The uncontrolled value when the comparison is initially rendered.
   * @default 50
   */
  defaultValue?: number | undefined
  /** The share in percent of the Before layer that shows, from the start edge. */
  value?: number | undefined
  /** Callback fired when the value changes. */
  onValueChange?:
    | ((value: number, eventDetails: ImageCompareRootChangeEventDetails) => void)
    | undefined
  /** Callback fired when a change is committed: on release, per key, per input change. */
  onValueCommitted?:
    | ((value: number, eventDetails: ImageCompareRootCommitEventDetails) => void)
    | undefined
  /**
   * The axis the divider moves along.
   * @default 'horizontal'
   */
  orientation?: 'horizontal' | 'vertical' | undefined
  /**
   * The granularity of the value, in percent.
   * @default 1
   */
  step?: number | undefined
  /**
   * The percent moved by Page Up/Page Down and Shift + an arrow key.
   * @default 10
   */
  largeStep?: number | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the divider follows a mouse that moves over the comparison.
   * @default false
   */
  moveOnHover?: boolean | undefined
  /**
   * The locale used by `Intl.NumberFormat` when formatting the value text.
   * Defaults to the user's runtime locale.
   */
  locale?: Intl.LocalesArgument | undefined
}

export type ImageCompareBeforeState = ImageCompareRootState

export interface ImageCompareBeforeProps extends PartProps<ImageCompareBeforeState> {}

export type ImageCompareAfterState = ImageCompareRootState

export interface ImageCompareAfterProps extends PartProps<ImageCompareAfterState> {}

export type ImageCompareDividerState = ImageCompareRootState

export interface ImageCompareDividerProps extends PartProps<ImageCompareDividerState> {}

export type ImageCompareHandleState = ImageCompareRootState

export interface ImageCompareHandleProps extends Pick<
  PartProps<ImageCompareHandleState>,
  'render' | 'class' | 'style' | 'ref' | 'children'
> {
  [attribute: string]: unknown
  'aria-describedby'?: string | undefined
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  /** A user-friendly name for the `aria-valuenow` attribute. */
  'aria-valuetext'?: string | undefined
  /** A function which returns a user-friendly name for the `aria-valuenow` attribute. */
  getAriaValueText?: ((formattedValue: string, value: number) => string) | null | undefined
  /** A ref to access the nested input element. */
  inputRef?:
    | { current: HTMLInputElement | null }
    | ((element: HTMLInputElement | null) => void)
    | undefined
  /** A blur handler of the nested input element. */
  onblur?: ((event: FocusEvent) => void) | undefined
  /** A focus handler of the nested input element. */
  onfocus?: ((event: FocusEvent) => void) | undefined
  /** A key down handler of the nested input element. */
  onkeydown?: ((event: KeyboardEvent) => void) | undefined
  /** The tab index of the nested input element. */
  tabIndex?: number | undefined
}

export interface ImageCompareInputProps extends PartProps<ImageCompareRootState> {}
