import { omit } from 'solid-js'
import { AnnouncementBanner as AnnouncementBannerPrimitive } from '@hamur/ui-solid/announcement-banner'
import {
  type AnnouncementBannerRootProps,
  type AnnouncementBannerRegionProps,
  type AnnouncementBannerItemProps,
  type AnnouncementBannerCloseProps,
  type AnnouncementBannerStatusProps,
} from '@hamur/ui-solid/announcement-banner'
import {
  announcementBannerClassName,
  announcementBannerRegionClassName,
  announcementBannerItemClassName,
  announcementBannerCloseClassName,
  announcementBannerStatusClassName,
} from '../styles/announcement-banner.ts'
import { cn } from '../styles/utils.ts'

function AnnouncementBanner(props: AnnouncementBannerRootProps) {
  const rest = omit(props, 'class')
  return (
    <AnnouncementBannerPrimitive.Root
      data-slot="announcement-banner"
      class={cn(announcementBannerClassName, props.class)}
      {...rest}
    />
  )
}

function AnnouncementBannerRegion(props: AnnouncementBannerRegionProps) {
  const rest = omit(props, 'class')
  return (
    <AnnouncementBannerPrimitive.Region
      data-slot="announcement-banner-region"
      class={cn(announcementBannerRegionClassName, props.class)}
      {...rest}
    />
  )
}

function AnnouncementBannerItem(props: AnnouncementBannerItemProps) {
  const rest = omit(props, 'class')
  return (
    <AnnouncementBannerPrimitive.Item
      data-slot="announcement-banner-item"
      class={cn(announcementBannerItemClassName, props.class)}
      {...rest}
    />
  )
}

function AnnouncementBannerClose(props: AnnouncementBannerCloseProps) {
  const rest = omit(props, 'class')
  return (
    <AnnouncementBannerPrimitive.Close
      data-slot="announcement-banner-item-close"
      class={cn(announcementBannerCloseClassName, props.class)}
      {...rest}
    />
  )
}

function AnnouncementBannerStatus(props: AnnouncementBannerStatusProps) {
  const rest = omit(props, 'class')
  return (
    <AnnouncementBannerPrimitive.Status
      data-slot="announcement-banner-status"
      class={cn(announcementBannerStatusClassName, props.class)}
      {...rest}
    />
  )
}

export {
  AnnouncementBanner,
  AnnouncementBannerRegion,
  AnnouncementBannerItem,
  AnnouncementBannerClose,
  AnnouncementBannerStatus,
}
