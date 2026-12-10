'use client'
import { useIsoLayoutEffect } from '@hamur/ui-utils/useIsoLayoutEffect'
import { avatarPrimitive } from '@hamur/ui-dom/avatar'
import type { AvatarApi } from '@hamur/ui-dom/avatar'
import type { BaseUIComponentProps } from '../../internals/types'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { AvatarRootState } from '../root/AvatarRoot'

/**
 * Rendered when the image fails to load or when no image is provided.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Avatar](https://base-ui.com/react/components/avatar)
 */
export function AvatarFallback(componentProps: AvatarFallback.Props) {
  const instance = useRootInstance(instanceContext(avatarPrimitive), 'Avatar')
  useIsoLayoutEffect(() => (instance.api as AvatarApi).fallback(), [instance, componentProps.delay])
  return usePart(instance, 'fallback', componentProps as UsePartProps, 'span')
}

export interface AvatarFallbackState extends AvatarRootState {}

export interface AvatarFallbackProps extends BaseUIComponentProps<'span', AvatarFallbackState> {
  /**
   * How long to wait before showing the fallback. Specified in milliseconds.
   *
   * @default 0
   */
  delay?: number | undefined
}

export namespace AvatarFallback {
  export type State = AvatarFallbackState
  export type Props = AvatarFallbackProps
}
