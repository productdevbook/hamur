import type {
  LoadingOverlayBlockedChangeEventDetails,
  LoadingOverlayBlockedChangeReason,
  LoadingOverlayLabels,
  LoadingOverlayOverlayState as CoreLoadingOverlayOverlayState,
  LoadingOverlayState as CoreLoadingOverlayState,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export interface LoadingOverlayRootState extends CoreLoadingOverlayState {}
export interface LoadingOverlayContentState extends CoreLoadingOverlayState {}
export interface LoadingOverlayOverlayState extends CoreLoadingOverlayOverlayState {}
export type { LoadingOverlayBlockedChangeEventDetails, LoadingOverlayLabels }
export type LoadingOverlayBlockedChangeEventReason = LoadingOverlayBlockedChangeReason

type LoadingOverlayFocusOption =
  | boolean
  | { current: HTMLElement | null }
  | (() => boolean | HTMLElement | null | void)

export interface LoadingOverlayRootProps extends Omit<PartProps<LoadingOverlayRootState>, 'ref'> {
  ref?: HTMLDivElement | null | undefined
  /**
   * Whether the region is busy. The component never changes it.
   * @default false
   */
  loading?: boolean | undefined
  /**
   * The milliseconds before the overlay shows and the region is blocked. A shorter load shows
   * nothing; `0` blocks at once.
   * @default 200
   */
  delay?: number | undefined
  /**
   * The milliseconds the overlay stays once shown.
   * @default 500
   */
  minDuration?: number | undefined
  /** The announced texts, in English by default. An empty text announces nothing. */
  labels?: Partial<LoadingOverlayLabels> | undefined
  /**
   * Determines the element to focus when the region is given back, when focus was in it or is in
   * the Overlay: the element that was focused by default, `false` to leave focus on the Root.
   */
  finalFocus?: LoadingOverlayFocusOption | undefined
  /**
   * Event handler called when the region is blocked and when it is given back. On `false` its
   * controls can be focused already.
   */
  onBlockedChange?:
    | ((blocked: boolean, eventDetails: LoadingOverlayBlockedChangeEventDetails) => void)
    | undefined
}

export interface LoadingOverlayContentProps extends Omit<
  PartProps<LoadingOverlayContentState>,
  'ref'
> {
  ref?: HTMLDivElement | null | undefined
}

export interface LoadingOverlayOverlayProps extends Omit<
  PartProps<LoadingOverlayOverlayState>,
  'ref'
> {
  ref?: HTMLDivElement | null | undefined
  /**
   * Whether to keep the element in the DOM while the overlay is not shown.
   * @default false
   */
  keepMounted?: boolean | undefined
}
