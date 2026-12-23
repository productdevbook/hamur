'use client'
import * as React from 'react'
import type {
  AnnouncementBannerDismissedChangeDetails,
  AnnouncementBannerItem,
  AnnouncementBannerLabels,
  AnnouncementBannerStorage,
} from '@hamur/ui-core'
import {
  announcementBannerPrimitive,
  announcementBannerTags,
} from '@hamur/ui-dom/announcement-banner'
import type {
  AnnouncementBannerActions,
  AnnouncementBannerFinalFocus,
} from '@hamur/ui-dom/announcement-banner'
import { getAnnouncementBannerPrehydrationScript } from '@hamur/ui-dom/announcement-banner-prehydration'
import { PrehydrationScript } from '../../internals/PrehydrationScript'
import { createParts, instanceContext } from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'

const announcementBannerRoot: RootCapability = (instance, _options, props) => {
  const script = getAnnouncementBannerPrehydrationScript(instance.options as never)
  return {
    props: script
      ? {
          ...props,
          children: (
            <React.Fragment>
              {props.children as React.ReactNode}
              <PrehydrationScript script={script} />
            </React.Fragment>
          ),
        }
      : props,
  }
}

export const announcementBannerParts = createParts(
  announcementBannerPrimitive,
  announcementBannerTags,
  announcementBannerRoot,
)

/**
 * Holds the messages and which of them the reader dismissed, and shows one at a time. It is not the
 * `banner` landmark.
 * Renders a `<div>` element.
 */
export const AnnouncementBannerRoot = announcementBannerParts.Root as unknown as (
  props: AnnouncementBannerRoot.Props,
) => React.JSX.Element

export interface AnnouncementBannerRootState {
  /** The value of the message that is shown, `null` for none. */
  current: string | null
}

export interface AnnouncementBannerRootProps extends BaseUIComponentProps<
  'div',
  AnnouncementBannerRootState
> {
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

export type AnnouncementBannerRootChangeEventDetails = AnnouncementBannerDismissedChangeDetails
export type AnnouncementBannerRootChangeEventReason =
  AnnouncementBannerDismissedChangeDetails['reason']

export namespace AnnouncementBannerRoot {
  export type State = AnnouncementBannerRootState
  export type Props = AnnouncementBannerRootProps
  export type ChangeEventDetails = AnnouncementBannerRootChangeEventDetails
  export type ChangeEventReason = AnnouncementBannerRootChangeEventReason
}

const RegionPart = announcementBannerParts.Region as React.FC<AnnouncementBannerRegion.Props>

/**
 * The landmark around the messages, named by `labels.region`, hidden while none is shown.
 * Renders a `<section>` element.
 */
export function AnnouncementBannerRegion(props: AnnouncementBannerRegion.Props) {
  const instance = React.useContext(instanceContext(announcementBannerPrimitive))
  // The prehydration script writes `hidden`: the first render may differ from the server's.
  const script = instance && getAnnouncementBannerPrehydrationScript(instance.options as never)
  return <RegionPart {...props} {...(script ? { suppressHydrationWarning: true } : null)} />
}

export type AnnouncementBannerRegionState = AnnouncementBannerRootState

export interface AnnouncementBannerRegionProps extends BaseUIComponentProps<
  'section',
  AnnouncementBannerRegionState
> {}

export namespace AnnouncementBannerRegion {
  export type State = AnnouncementBannerRegionState
  export type Props = AnnouncementBannerRegionProps
}

/**
 * The visually hidden live region that says a message which arrives after the page loaded. Place it in
 * the Root, outside the Region.
 * Renders a `<div>` element.
 */
export const AnnouncementBannerStatus = announcementBannerParts.Status as unknown as (
  props: AnnouncementBannerStatus.Props,
) => React.JSX.Element

export type AnnouncementBannerStatusState = AnnouncementBannerRootState

export interface AnnouncementBannerStatusProps extends BaseUIComponentProps<
  'div',
  AnnouncementBannerStatusState
> {}

export namespace AnnouncementBannerStatus {
  export type State = AnnouncementBannerStatusState
  export type Props = AnnouncementBannerStatusProps
}
