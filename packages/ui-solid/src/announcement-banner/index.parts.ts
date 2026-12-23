import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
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
import type { PartProps } from '../internals/Element'
import { announcementBannerItemParts, announcementBannerParts } from './AnnouncementBannerParts'

export type AnnouncementBannerRootChangeEventDetails = AnnouncementBannerDismissedChangeDetails
export type AnnouncementBannerRootChangeEventReason =
  AnnouncementBannerDismissedChangeDetails['reason']

export interface AnnouncementBannerRootState {
  /** The value of the message that is shown, `null` for none. */
  current: string | null
}
export type AnnouncementBannerRegionState = AnnouncementBannerRootState
export type AnnouncementBannerStatusState = AnnouncementBannerRootState
export interface AnnouncementBannerItemState {
  /** The `value` of the message. */
  value: string
  /** Whether the message is the one shown. */
  current: boolean
  /** The transition status of the message. */
  transitionStatus: 'starting' | 'ending' | undefined
}
export type AnnouncementBannerCloseState = AnnouncementBannerItemState

/**
 * Holds the messages and which of them the reader dismissed, and shows one at a time. It is not the
 * `banner` landmark.
 * Renders a `<div>` element.
 */
export function Root(props: AnnouncementBannerRootProps): JSX.Element {
  return createComponent(announcementBannerParts.Root, props as never)
}

export interface AnnouncementBannerRootProps
  extends
    PartProps<AnnouncementBannerRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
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

/**
 * The landmark around the messages, named by `labels.region`, hidden while none is shown.
 * Renders a `<section>` element.
 */
export function Region(props: AnnouncementBannerRegionProps): JSX.Element {
  return createComponent(announcementBannerParts.Region, props as never)
}

export interface AnnouncementBannerRegionProps
  extends
    PartProps<AnnouncementBannerRegionState>,
    Omit<JSX.HTMLAttributes<HTMLElement>, 'class' | 'style' | 'ref' | 'children'> {}

/**
 * The visually hidden live region that says a message which arrives after the page loaded. Place it in
 * the Root, outside the Region.
 * Renders a `<div>` element.
 */
export function Status(props: AnnouncementBannerStatusProps): JSX.Element {
  return createComponent(announcementBannerParts.Status, props as never)
}

export interface AnnouncementBannerStatusProps
  extends
    PartProps<AnnouncementBannerStatusState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

/**
 * One message. It is hidden unless it is the one shown, and takes focus when the one before it is
 * dismissed.
 * Renders a `<div>` element.
 */
export function Item(props: AnnouncementBannerItemProps): JSX.Element {
  return createComponent(announcementBannerItemParts.Root, props as never)
}

export interface AnnouncementBannerItemProps
  extends
    PartProps<AnnouncementBannerItemState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The `value` of the message in the Root's `items`.
   */
  value: string
}

/**
 * The button that dismisses its message, named by `labels.close`. It renders nothing for a message that
 * is not dismissible.
 * Renders a `<button>` element.
 */
export function Close(props: AnnouncementBannerCloseProps): JSX.Element {
  return createComponent(announcementBannerItemParts.Close, props as never)
}

export interface AnnouncementBannerCloseProps
  extends
    PartProps<AnnouncementBannerCloseState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}
