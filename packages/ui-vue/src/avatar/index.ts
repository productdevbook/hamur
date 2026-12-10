import { getCurrentInstance, onBeforeUnmount, onMounted, onUpdated, watch } from 'vue'
import type { AvatarState, ImageLoadingStatus } from '@hamur/ui-core'
import { avatarPrimitive, avatarTags } from '@hamur/ui-dom/avatar'
import type { AvatarApi } from '@hamur/ui-dom/avatar'
import { createBareParts } from '../primitive'
import type { PartLife } from '../primitive'
import type { TransitionStatus } from '../internals'

export type { AvatarState, ImageLoadingStatus }
export type AvatarRootState = AvatarState
export interface AvatarImageState extends AvatarRootState {
  /** The transition status of the component. */
  transitionStatus: TransitionStatus
}
export type AvatarFallbackState = AvatarRootState

export const AvatarImageDataAttributes = {
  /** Present while the image is loading. */
  loading: 'data-loading',
  /** Present when the image failed to load. */
  error: 'data-error',
  /** Present when the image begins animating in. */
  startingStyle: 'data-starting-style',
  /** Present when the image is animating out. */
  endingStyle: 'data-ending-style',
} as const

type Props = Record<string, any>

/** The props a native `<img>` takes, written in either case. */
const nativeProps = (props: Props, attrs: Props) =>
  new Proxy(props, { get: (target, key: string) => target[key] ?? attrs[key.toLowerCase()] })

/** The attributes with an empty `alt` in front unless the author wrote one. */
const withEmptyAlt = (attrs: Props) =>
  new Proxy(attrs, {
    get: (target, key) => (key === 'alt' ? (target.alt ?? '') : target[key as string]),
    has: (target, key) => key === 'alt' || key in target,
    ownKeys: (target) => [...new Set(['alt', ...Reflect.ownKeys(target)])],
    getOwnPropertyDescriptor: (target, key) =>
      key === 'alt'
        ? { value: target.alt ?? '', enumerable: true, configurable: true, writable: true }
        : Reflect.getOwnPropertyDescriptor(target, key),
  })

const imageLife: PartLife = (instance, props, attrs) => {
  const view = nativeProps(props, attrs)
  const api = instance.api as AvatarApi
  const self = getCurrentInstance()!
  let mounted: (() => void) | undefined
  let stop: (() => void) | undefined
  let last: unknown[] = []
  const keys = () => [
    view.keepMounted,
    view.src,
    view.srcSet,
    view.sizes,
    view.crossOrigin,
    view.referrerPolicy,
    view.keepMounted ? view.render : undefined,
  ]
  const run = () => {
    stop?.()
    last = keys()
    stop = api.image()
  }
  onMounted(() => {
    mounted = api.mountImage()
    run()
    // A function ref called when the parent next renders needs the element by then.
    self.update()
  })
  onUpdated(() => {
    if (keys().some((value, index) => !Object.is(value, last[index]))) run()
  })
  onBeforeUnmount(() => {
    stop?.()
    mounted?.()
  })
  return { props: view, attrs: withEmptyAlt(attrs) }
}

const fallbackLife: PartLife = (instance, props) => {
  const api = instance.api as AvatarApi
  let stop: (() => void) | undefined
  const run = () => {
    stop?.()
    stop = api.fallback()
  }
  onMounted(run)
  watch(() => props.delay, run, { flush: 'post' })
  onBeforeUnmount(() => stop?.())
}

const parts = createBareParts(avatarPrimitive, avatarTags, undefined, {
  image: imageLife,
  fallback: fallbackLife,
})

/** Displays a user's profile picture, initials, or fallback icon. Renders a `<span>` element. */
export const AvatarRoot = parts.Root

/** The image to be displayed in the avatar. Renders an `<img>` element. */
export const AvatarImage = parts.Image

/** Rendered when the image fails to load or when no image is provided. Renders a `<span>` element. */
export const AvatarFallback = parts.Fallback

export const Avatar = {
  Root: parts.Root,
  Image: parts.Image,
  Fallback: parts.Fallback,
}
