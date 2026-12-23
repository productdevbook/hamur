'use client'
import * as React from 'react'
import {
  announcementBannerItemPrimitive,
  announcementBannerItemTags,
  announcementBannerPrimitive,
} from '@hamur/ui-dom/announcement-banner'
import { getAnnouncementBannerPrehydrationScript } from '@hamur/ui-dom/announcement-banner-prehydration'
import { createParts, instanceContext, useRootInstance } from '../../internals/primitive'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'

const itemParts = createParts(announcementBannerItemPrimitive, announcementBannerItemTags)
const ItemRoot = itemParts.Root as React.FC<any>

/**
 * One message. It is hidden unless it is the one shown, and takes focus when the one before it is
 * dismissed.
 * Renders a `<div>` element.
 */
export function AnnouncementBannerItem(props: AnnouncementBannerItem.Props) {
  const root = useRootInstance(instanceContext(announcementBannerPrimitive), 'AnnouncementBanner')
  // The prehydration script writes `hidden`: the first render may differ from the server's.
  const script = getAnnouncementBannerPrehydrationScript(root.options as never)
  return (
    <ItemRoot {...props} root={root} {...(script ? { suppressHydrationWarning: true } : null)} />
  )
}

export interface AnnouncementBannerItemState {
  /** The `value` of the message. */
  value: string
  /** Whether the message is the one shown. */
  current: boolean
  /** The transition status of the message. */
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface AnnouncementBannerItemProps extends BaseUIComponentProps<
  'div',
  AnnouncementBannerItemState
> {
  /**
   * The `value` of the message in the Root's `items`.
   */
  value: string
}

export namespace AnnouncementBannerItem {
  export type State = AnnouncementBannerItemState
  export type Props = AnnouncementBannerItemProps
}

/**
 * The button that dismisses its message, named by `labels.close`. It renders nothing for a message that
 * is not dismissible.
 * Renders a `<button>` element.
 */
export const AnnouncementBannerClose = itemParts.Close as unknown as (
  props: AnnouncementBannerClose.Props,
) => React.JSX.Element

export type AnnouncementBannerCloseState = AnnouncementBannerItemState

export interface AnnouncementBannerCloseProps
  extends NativeButtonProps, BaseUIComponentProps<'button', AnnouncementBannerCloseState> {}

export namespace AnnouncementBannerClose {
  export type State = AnnouncementBannerCloseState
  export type Props = AnnouncementBannerCloseProps
}
