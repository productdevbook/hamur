import { defineComponent, h, shallowRef } from 'vue'
import type {
  AnimatedImageLabels,
  AnimatedImagePlayingChangeEventDetails,
  AnimatedImagePlayingChangeReason,
  AnimatedImageRootActions,
  ImageLoadingStatus,
} from '@hamur/ui-core'
import { animatedImagePrimitive, animatedImageTags } from '@hamur/ui-dom/animated-image'
import { keyed } from '../calendar-primitive'
import { labelledLife } from '../labelledLife'
import { createParts, toElement } from '../primitive'
import type { PartLife } from '../primitive'

export interface AnimatedImageRootState {
  /** Whether the image is animated. */
  playing: boolean
  /** Whether the user asks for reduced motion. */
  reducedMotion: boolean
}
export type AnimatedImagePlayControlState = AnimatedImageRootState
export interface AnimatedImageImageState {
  /** Whether the image is animated. */
  playing: boolean
  /** The loading status of the shown image. */
  imageLoadingStatus: ImageLoadingStatus
}
export interface AnimatedImageStillState {
  /** Whether the still is shown. */
  visible: boolean
}

export type AnimatedImageRootPlayingChangeEventReason = AnimatedImagePlayingChangeReason
export type AnimatedImageRootPlayingChangeEventDetails = AnimatedImagePlayingChangeEventDetails
export type AnimatedImageRootLabels = AnimatedImageLabels
export type { AnimatedImageRootActions, ImageLoadingStatus }

const ROOT_ATTRIBUTES = {
  /** Present while the image is animated. */
  playing: 'data-playing',
  /** Present while the user asks for reduced motion. */
  reducedMotion: 'data-reduced-motion',
} as const

export const AnimatedImageRootDataAttributes = ROOT_ATTRIBUTES
export const AnimatedImagePlayControlDataAttributes = ROOT_ATTRIBUTES
export const AnimatedImageImageDataAttributes = {
  /** Present while the image is loading. */
  loading: 'data-loading',
  /** Present when the image failed to load. */
  error: 'data-error',
} as const
export const AnimatedImageStillDataAttributes = {
  /** Present while the still is shown. */
  visible: 'data-visible',
} as const

/** The attributes without `names`, which the part reads as slot props. */
const without = (attrs: Record<string, unknown>, names: readonly string[]) =>
  new Proxy(attrs, {
    get: (target, key: string) => (names.includes(key) ? undefined : target[key]),
    has: (target, key: string) => !names.includes(key) && key in target,
    ownKeys: (target) => Reflect.ownKeys(target).filter((key) => !names.includes(key as string)),
    getOwnPropertyDescriptor: (target, key: string) =>
      names.includes(key) ? undefined : Reflect.getOwnPropertyDescriptor(target, key),
  })

// Vue declares no prop for a slot prop the docs leave to the element (`srcset`, `sizes`).
const fromAttrs = (keys: Record<string, readonly string[]>): PartLife => {
  const names = Object.values(keys).flat()
  return (_instance, props, attrs) => ({
    attrs: without(attrs, names),
    props: new Proxy(props, {
      get: (target, key: string) =>
        keys[key]
          ? keys[key].map((name) => attrs[name]).find((value) => value !== undefined)
          : target[key],
    }),
  })
}

const labelled = labelledLife({ slot: 'playControl' })

const parts = createParts(animatedImagePrimitive, animatedImageTags, undefined, {
  playControl: (instance, props, ...rest) => labelled(instance, keyed(props), ...rest),
  source: fromAttrs({ stillSrc: ['stillSrc'] }),
  image: fromAttrs({ srcSet: ['srcset', 'srcSet'], sizes: ['sizes'] }),
})

/**
 * Groups an animated image with the control that stops it. Position it, so the PlayControl and
 * the Still can lie over the Image.
 * Renders a `<div>` element.
 */
export const AnimatedImageRoot = parts.Root

/**
 * Stops and plays the image; named by what pressing it does and described by the Image. Place it
 * before the Image.
 * Renders a `<button>` element.
 */
export const AnimatedImagePlayControl = parts.PlayControl

const Image = /* @__PURE__ */ defineComponent({
  name: 'AnimatedImageImage',
  inheritAttrs: false,
  props: {
    src: { type: String, default: undefined },
    stillSrc: { type: String, default: undefined },
    onLoadingStatusChange: { type: Function, default: undefined },
    render: { type: null, default: undefined },
  },
  setup(props, { attrs, expose }) {
    const image = shallowRef()
    expose({
      rootRef: {
        get current() {
          return (toElement(image.value) as HTMLImageElement | undefined) ?? null
        },
      },
    })
    return () => {
      const { stillSrc } = props
      const own = Object.fromEntries(
        Object.entries(props).filter(([, value]) => value !== undefined),
      )
      const node = h(parts.Image, { ...attrs, ...own, ref: image } as never)
      return stillSrc
        ? h(parts.Picture, null, {
            default: () => [h(parts.Source, { stillSrc } as never), node],
          })
        : node
    }
  },
})

/**
 * The animated image. Give it an `alt`, empty when it is decorative.
 * Renders an `<img>` element, inside a `<picture>` when `stillSrc` is set.
 */
export const AnimatedImageImage = Image as unknown as typeof parts.Image

/**
 * The first frame of the Image, over it while it is stopped. Rendered only when the Image has no
 * `stillSrc`, and hidden from assistive technology. Give it the box, `object-fit` and
 * `object-position` of the Image.
 * Renders a `<canvas>` element.
 */
export const AnimatedImageStill = parts.Still

export const AnimatedImage = {
  Root: AnimatedImageRoot,
  PlayControl: AnimatedImagePlayControl,
  Image: AnimatedImageImage,
  Still: AnimatedImageStill,
}
