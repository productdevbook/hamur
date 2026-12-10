'use client'
import type * as React from 'react'
import { useIsoLayoutEffect } from '@hamur/ui-utils/useIsoLayoutEffect'
import type { ImageLoadingStatus } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import type { AvatarApi } from '@hamur/ui-dom/avatar'
import { NOOP } from '../../internals/noop'

interface UseImageLoadingStatusOptions {
  referrerPolicy?: React.HTMLAttributeReferrerPolicy | undefined
  crossOrigin?: React.ImgHTMLAttributes<HTMLImageElement>['crossOrigin'] | undefined
  sizes?: React.ImgHTMLAttributes<HTMLImageElement>['sizes'] | undefined
  srcSet?: React.ImgHTMLAttributes<HTMLImageElement>['srcSet'] | undefined
  render?: unknown
}

/**
 * The Image's work over its life (the preload, or the status of its `keepMounted` element) and the
 * status the parts read. Upstream's `AvatarFallback` test mocks this module to set that status.
 */
export function useImageLoadingStatus(
  src: string | undefined,
  { referrerPolicy, crossOrigin, sizes, srcSet, render }: UseImageLoadingStatusOptions,
  enabled: boolean,
  instance: AnyInstance,
) {
  useIsoLayoutEffect(
    () => (instance.api as AvatarApi).image(),
    [instance, enabled, src, srcSet, sizes, crossOrigin, referrerPolicy, enabled || render],
  )
  return [instance.state.imageLoadingStatus as ImageLoadingStatus, NOOP] as const
}
