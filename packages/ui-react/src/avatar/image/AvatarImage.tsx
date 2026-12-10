'use client'
import type * as React from 'react'
import { useIsoLayoutEffect } from '@hamur/ui-utils/useIsoLayoutEffect'
import { avatarPrimitive } from '@hamur/ui-dom/avatar'
import type { AvatarApi } from '@hamur/ui-dom/avatar'
import type { BaseUIComponentProps } from '../../internals/types'
import { holdWrites, instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { TransitionStatus } from '../../internals/useTransitionStatus'
import type { AvatarRootState, ImageLoadingStatus } from '../root/AvatarRoot'
import { useImageLoadingStatus } from './useImageLoadingStatus'

/**
 * The image to be displayed in the avatar.
 * Renders an `<img>` element.
 *
 * Documentation: [Base UI Avatar](https://base-ui.com/react/components/avatar)
 */
export function AvatarImage(componentProps: AvatarImage.Props) {
  const instance = useRootInstance(instanceContext(avatarPrimitive), 'Avatar')
  const api = () => instance.api as AvatarApi
  const keepMounted = componentProps.keepMounted ?? false
  const [status] = useImageLoadingStatus(componentProps.src, componentProps, !keepMounted, instance)
  if (status !== instance.state.imageLoadingStatus) {
    holdWrites(instance, () => api().setStatus(status))
  }
  useIsoLayoutEffect(() => api().mountImage(), [instance])
  // React's own `img` default: an empty `alt` unless a `render` element replaces the tag.
  const props = componentProps.render ? componentProps : { alt: '', ...componentProps }
  return usePart(instance, 'image', props as UsePartProps, 'img')
}

export interface AvatarImageState extends AvatarRootState {
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface AvatarImageProps extends BaseUIComponentProps<
  'img',
  AvatarImageState,
  React.ComponentPropsWithRef<'img'>
> {
  /**
   * Callback fired when the loading status changes.
   */
  onLoadingStatusChange?: ((status: ImageLoadingStatus) => void) | undefined
  /**
   * Whether the image element stays mounted and loads in place instead of being preloaded.
   * Supports `loading="lazy"` and optimized image components such as `next/image`.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace AvatarImage {
  export type State = AvatarImageState
  export type Props = AvatarImageProps
}
