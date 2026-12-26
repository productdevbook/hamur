'use client'

import { AnnouncementBanner as AnnouncementBannerPrimitive } from '@hamur/ui-react/announcement-banner'
import {
  announcementBannerClassName,
  announcementBannerRegionClassName,
  announcementBannerItemClassName,
  announcementBannerCloseClassName,
  announcementBannerStatusClassName,
} from '../styles/announcement-banner.ts'
import { cn } from '../styles/utils.ts'

function AnnouncementBanner({ className, ...props }: AnnouncementBannerPrimitive.Root.Props) {
  return (
    <AnnouncementBannerPrimitive.Root
      data-slot="announcement-banner"
      className={
        typeof className === 'function'
          ? (state) => cn(announcementBannerClassName, className(state))
          : cn(announcementBannerClassName, className)
      }
      {...props}
    />
  )
}

function AnnouncementBannerRegion({
  className,
  ...props
}: AnnouncementBannerPrimitive.Region.Props) {
  return (
    <AnnouncementBannerPrimitive.Region
      data-slot="announcement-banner-region"
      className={
        typeof className === 'function'
          ? (state) => cn(announcementBannerRegionClassName, className(state))
          : cn(announcementBannerRegionClassName, className)
      }
      {...props}
    />
  )
}

function AnnouncementBannerItem({ className, ...props }: AnnouncementBannerPrimitive.Item.Props) {
  return (
    <AnnouncementBannerPrimitive.Item
      data-slot="announcement-banner-item"
      className={
        typeof className === 'function'
          ? (state) => cn(announcementBannerItemClassName, className(state))
          : cn(announcementBannerItemClassName, className)
      }
      {...props}
    />
  )
}

function AnnouncementBannerClose({ className, ...props }: AnnouncementBannerPrimitive.Close.Props) {
  return (
    <AnnouncementBannerPrimitive.Close
      data-slot="announcement-banner-item-close"
      className={
        typeof className === 'function'
          ? (state) => cn(announcementBannerCloseClassName, className(state))
          : cn(announcementBannerCloseClassName, className)
      }
      {...props}
    />
  )
}

function AnnouncementBannerStatus({
  className,
  ...props
}: AnnouncementBannerPrimitive.Status.Props) {
  return (
    <AnnouncementBannerPrimitive.Status
      data-slot="announcement-banner-status"
      className={
        typeof className === 'function'
          ? (state) => cn(announcementBannerStatusClassName, className(state))
          : cn(announcementBannerStatusClassName, className)
      }
      {...props}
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
