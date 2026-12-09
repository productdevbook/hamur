import type { Props } from './props'

export type ImageLoadingStatus = 'idle' | 'loading' | 'loaded' | 'error'

export interface AvatarState {
  /** The image loading status. */
  imageLoadingStatus: ImageLoadingStatus
}

/**
 * Whether the fallback renders: never once the image loaded, and with a delay only after it
 * has passed.
 */
export function isAvatarFallbackVisible(
  status: ImageLoadingStatus,
  delay: number,
  delayPassed: boolean,
) {
  return status !== 'loaded' && (delay === 0 || delayPassed)
}

export interface AvatarImageStatusHandlers {
  onLoad(): void
  onError(): void
}

/**
 * The props of an image that stays mounted (`keepMounted`). Presence no longer implies the image
 * loaded, so the not-loaded states get their own hooks, and the fallback owns the accessible name
 * until the image is displayable.
 */
export function getAvatarKeepMountedImageProps(
  status: ImageLoadingStatus,
  handlers: AvatarImageStatusHandlers,
): Props {
  return {
    'data-loading': status === 'loading' ? '' : undefined,
    'data-error': status === 'error' ? '' : undefined,
    'aria-hidden': status !== 'loaded' || undefined,
    onLoad: handlers.onLoad,
    onError: handlers.onError,
  }
}

export interface AvatarImageSource {
  src?: string | undefined
  srcSet?: string | undefined
  sizes?: string | undefined
}

/**
 * The source props, applied after every other prop: Safari and Firefox start fetching as soon as
 * `src` lands and ignore a `loading` or `srcSet` that arrives after it.
 */
export function getAvatarImageSourceProps({ src, srcSet, sizes }: AvatarImageSource): Props {
  const props: Props = {}
  if (sizes !== undefined) {
    props.sizes = sizes
  }
  if (srcSet !== undefined) {
    props.srcSet = srcSet
  }
  if (src !== undefined) {
    props.src = src
  }
  return props
}

/**
 * The transition status of a `keepMounted` image: it never unmounts, so an exit transition
 * would play and then reverse itself once the status is cleared.
 */
export function getAvatarImageTransitionStatus<T>(
  keepMounted: boolean,
  transitionStatus: T,
): T | undefined {
  return keepMounted && transitionStatus === 'ending' ? undefined : transitionStatus
}

/**
 * The props an image has before any other: an empty `alt`, so a decorative avatar image is not
 * announced. A consumer's own `alt` replaces it.
 */
export function getAvatarImageDefaultProps(): Props {
  return { alt: '' }
}

/**
 * Tells whether a loading status is worth reporting: never `idle`, and never the status that was
 * reported last. A source swap between two loaded images passes through `loading` and back to
 * `loaded` in one pass, which must stay silent because the status did not change.
 */
export function createAvatarStatusChangeFilter(): (status: ImageLoadingStatus) => boolean {
  let reported: ImageLoadingStatus = 'idle'
  return (status) => {
    if (status === 'idle' || status === reported) {
      return false
    }
    reported = status
    return true
  }
}
