import type { JSX } from '@solidjs/web'
import { avatarPrimitive } from '@hamur/ui-dom/avatar'
import type { AvatarApi } from '@hamur/ui-dom/avatar'
import type { PartProps } from '../internals/Element'
import { createEffectOn } from '../internals/popups/effects'
import { usePart, useRootInstance } from '../internals/primitive'
import type { AvatarRootState } from './AvatarRoot'

/**
 * Rendered when the image fails to load or when no image is provided.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Avatar](https://base-ui.com/react/components/avatar)
 */
export function AvatarFallback(props: AvatarFallbackProps) {
  const instance = useRootInstance(avatarPrimitive, 'Avatar')
  const part = usePart(instance, 'fallback', props as never, 'span')
  createEffectOn(
    () => [props.delay ?? 0],
    () => (instance.api as AvatarApi).fallback(),
  )
  return part
}

export interface AvatarFallbackState extends AvatarRootState {}

export interface AvatarFallbackProps
  extends
    PartProps<AvatarFallbackState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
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
