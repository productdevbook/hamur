import { createEffect, createSignal, merge, omit, onSettled } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { ImageLoadingStatus } from '@hamur/ui-core'
import { avatarPrimitive } from '@hamur/ui-dom/avatar'
import type { AvatarApi } from '@hamur/ui-dom/avatar'
import type { PartProps } from '../internals/Element'
import { createEffectOn } from '../internals/popups/effects'
import { usePart, useRootInstance } from '../internals/primitive'
import type { TransitionStatus } from '../internals/transition'
import type { AvatarRootState } from './AvatarRoot'

const SOURCE = ['src', 'srcSet', 'sizes', 'crossOrigin', 'referrerPolicy']

/**
 * The image to be displayed in the avatar.
 * Renders an `<img>` element.
 *
 * Documentation: [Base UI Avatar](https://base-ui.com/react/components/avatar)
 */
export function AvatarImage(props: AvatarImageProps) {
  const instance = useRootInstance(avatarPrimitive, 'Avatar')
  const api = instance.api as AvatarApi
  // The names a native `<img>` takes are written in either case.
  const slot = merge({ alt: '' }, omit(props, 'srcset', 'crossorigin', 'referrerpolicy'), {
    get srcSet() {
      return props.srcSet ?? props.srcset
    },
    get crossOrigin() {
      return props.crossOrigin ?? props.crossorigin
    },
    get referrerPolicy() {
      return props.referrerPolicy ?? props.referrerpolicy
    },
    // A source attribute that is unset must not override the `render` element's own.
    get render() {
      const render = props.render
      return (
        render &&
        ((own: Record<string, unknown>, state: AvatarImageState) =>
          render(omit(own, ...SOURCE.filter((name) => own[name] === undefined)), state))
      )
    },
  })
  const part = usePart(instance, 'image', slot as never, 'img')
  onSettled(() => api.mountImage())
  // A second pass, so the element carries the new source when `keepMounted` reads its status.
  const [revision, setRevision] = createSignal(0, { ownedWrite: true })
  createEffectOn(
    () => {
      const { src, srcSet, sizes, crossOrigin, referrerPolicy, keepMounted } = slot
      const sources = [src, srcSet, sizes, crossOrigin, referrerPolicy, keepMounted]
      // A stable render function can supply a different image source on each update.
      return keepMounted && props.render ? [sources] : sources
    },
    () => {
      setRevision((n) => n + 1)
    },
  )
  createEffect(revision, () => api.image(), { defer: true })
  return part
}

export interface AvatarImageState extends AvatarRootState {
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface AvatarImageProps
  extends
    PartProps<AvatarImageState>,
    Omit<JSX.ImgHTMLAttributes<HTMLImageElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Callback fired when the loading status changes.
   */
  onLoadingStatusChange?: ((status: ImageLoadingStatus) => void) | undefined
  /**
   * Whether the image element stays mounted and loads in place instead of being preloaded.
   * Supports `loading="lazy"` and optimized image components.
   * @default false
   */
  keepMounted?: boolean | undefined
  /**
   * The `srcset` of the image, written in either case.
   */
  srcSet?: string | undefined
  /**
   * The `crossorigin` of the image, written in either case.
   */
  crossOrigin?: 'anonymous' | 'use-credentials' | '' | undefined
  /**
   * The `referrerpolicy` of the image, written in either case.
   */
  referrerPolicy?: ReferrerPolicy | undefined
}

export namespace AvatarImage {
  export type State = AvatarImageState
  export type Props = AvatarImageProps
}
