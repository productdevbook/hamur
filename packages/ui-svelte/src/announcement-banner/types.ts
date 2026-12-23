import type {
  AnnouncementBannerDismissedChangeDetails,
  AnnouncementBannerItem,
  AnnouncementBannerLabels,
  AnnouncementBannerStorage,
} from '@hamur/ui-core'
import type {
  AnnouncementBannerActions,
  AnnouncementBannerFinalFocus,
} from '@hamur/ui-dom/announcement-banner'
import type { PartProps } from '../internals/primitive.svelte'

export type AnnouncementBannerRootChangeEventDetails = AnnouncementBannerDismissedChangeDetails
export type AnnouncementBannerRootChangeEventReason =
  AnnouncementBannerDismissedChangeDetails['reason']

export interface AnnouncementBannerRootState {
  /** The value of the message that is shown, `null` for none. */
  current: string | null
}

export interface AnnouncementBannerRootProps extends PartProps<AnnouncementBannerRootState> {
  /**
   * The messages, each with the `value` of its Item. The one with the highest `priority` that is not
   * dismissed is shown.
   */
  items: readonly AnnouncementBannerItem[]
  /**
   * The values of the dismissed messages, oldest first.
   *
   * To render an uncontrolled banner, use the `defaultDismissed` prop instead.
   */
  dismissed?: readonly string[] | undefined
  /**
   * The values of the messages initially dismissed.
   * @default []
   */
  defaultDismissed?: readonly string[] | undefined
  /**
   * Event handler called when a message is dismissed or shown again.
   */
  onDismissedChange?:
    | ((
        dismissed: readonly string[],
        eventDetails: AnnouncementBannerRootChangeEventDetails,
      ) => void)
    | undefined
  /**
   * Keeps the dismissed values across reloads under this key while they are uncontrolled. `null`
   * keeps nothing.
   * @default 'announcement-banner'
   */
  storageKey?: string | null | undefined
  /**
   * Where `storageKey` keeps them: `localStorage`, applied before the first paint, or a cookie that a
   * server reads with `readAnnouncementBannerStorage` and passes as `defaultDismissed`.
   * @default 'local'
   */
  storage?: AnnouncementBannerStorage | undefined
  /**
   * The element focused when the last message is dismissed while it holds focus. By default the
   * element focus came from, or the next one after the banner.
   */
  finalFocus?: AnnouncementBannerFinalFocus | undefined
  /**
   * The texts: `region` ("Announcements"), the name of the Region, and `close` ("Dismiss
   * announcement"), the name of the Close.
   */
  labels?: Partial<AnnouncementBannerLabels> | undefined
  /**
   * A ref to imperative actions: `dismiss` and `reset`.
   */
  actionsRef?: { current: AnnouncementBannerActions | null } | undefined
}

export type AnnouncementBannerRegionState = AnnouncementBannerRootState

export interface AnnouncementBannerRegionProps extends PartProps<AnnouncementBannerRegionState> {}

export type AnnouncementBannerStatusState = AnnouncementBannerRootState

export interface AnnouncementBannerStatusProps extends PartProps<AnnouncementBannerStatusState> {}

export interface AnnouncementBannerItemState {
  /** The `value` of the message. */
  value: string
  /** Whether the message is the one shown. */
  current: boolean
  /** The transition status of the message. */
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface AnnouncementBannerItemProps extends PartProps<AnnouncementBannerItemState> {
  /**
   * The `value` of the message in the Root's `items`.
   */
  value: string
}

export type AnnouncementBannerCloseState = AnnouncementBannerItemState

export interface AnnouncementBannerCloseProps extends PartProps<AnnouncementBannerCloseState> {
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}
