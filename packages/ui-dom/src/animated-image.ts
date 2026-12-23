import {
  ANIMATED_IMAGE_REDUCED_MOTION_QUERY,
  REASONS,
  createAvatarStatusChangeFilter,
  getAnimatedImageDensity,
  getAnimatedImagePlayControlLabel,
  getAnimatedImagePlaybackChange,
  getAnimatedImageSource,
  getAnimatedImageSrcSet,
  getAnimatedImageStillSize,
  getAnimatedImageWarnings,
  isAnimatedImageHidden,
  isAnimatedImageStillVisible,
} from '@hamur/ui-core'
import type {
  AnimatedImageImageState,
  AnimatedImageLabels,
  AnimatedImagePlaybackEvent,
  AnimatedImageRootActions,
  AnimatedImageState,
  AnimatedImageStillFacts,
  AnimatedImageStillState,
  ImageLoadingStatus,
} from '@hamur/ui-core'
import { defineOptions, definePrimitive, opt, pressable, ref } from '@hamur/ui-core/primitive/index'
import type { AnyInstance, PartTree, ResolvedOptions } from '@hamur/ui-core/primitive/index'
import { ownerWindow } from '@hamur/ui-utils/owner'
import { warn } from '@hamur/ui-utils/warn'
import { getRenderedImageStatus } from './avatar'
import { observeTriggerText } from './clipboard'
import { createMediaQuerySource } from './media-query'
import { Timeout } from './popups/timeout'

const DOCUMENT_POSITION_FOLLOWING = 4

const animatedImageOptions = /* @__PURE__ */ defineOptions({
  playing: /* @__PURE__ */ opt.boolean({
    controlled: true,
    default: true,
    reasons: [
      REASONS.triggerPress,
      REASONS.initial,
      REASONS.reducedMotion,
      REASONS.imperativeAction,
    ],
    doc: 'Whether the image is animated. To render an uncontrolled animated image, use\n`defaultPlaying` instead.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<AnimatedImageLabels>>({
    doc: "The PlayControl's names, in English by default.",
  }),
  actionsRef: /* @__PURE__ */ opt.value<{ current: AnimatedImageRootActions | null }>({
    doc: 'A ref to imperative actions: `play()` and `pause()`.',
  }),
})

export type AnimatedImageOptions = ResolvedOptions<typeof animatedImageOptions>

export interface AnimatedImageView extends AnimatedImageStillFacts {
  readonly reducedMotion: boolean
  /** Whether the Source is gone, which would show the still to a reader who asked to play. */
  readonly sourceReleased: boolean
  /** Each PlayControl's rendered text, by key, once bound; its `text` prop counts before. */
  readonly controlTexts: Readonly<Record<string, string>>
}

interface ImagePart {
  readonly props: { readonly stillSrc?: string | undefined }
  watchProps?(fn: () => void): () => void
}

export interface AnimatedImageApi {
  /** Stops or plays, as a press of the PlayControl. */
  press(event: Event, trigger: Element): void
  /** The Root's element: reduced motion is followed and `actionsRef` set while it is attached. */
  attachRoot(element: Element): () => void
  attachPlayControl(element: Element, key: string | undefined): () => void
  /** The `img`: its loading status, and the still drawn once it has loaded. */
  attachImage(element: HTMLImageElement, part: ImagePart): () => void
  attachStill(element: HTMLCanvasElement): () => void
  /** The `load` and `error` events of the `img`. */
  settleImage(status: 'loaded' | 'error'): void
}

function createAnimatedImageRuntime(context: {
  instance: AnyInstance
  state: object
  options: object
  set(key: string, value: unknown): void
  change(key: string, value: unknown, init: object): boolean
}): AnimatedImageApi {
  const { instance, set } = context
  const state = context.state as AnimatedImageView
  const options = context.options as AnimatedImageOptions & { defaultPlaying?: boolean }
  const controls = new Set<Element>()
  const checks = new Timeout()
  const release = new Timeout()
  const report = createAvatarStatusChangeFilter()
  let image: HTMLImageElement | null = null
  let imagePart: ImagePart | null = null
  let lastImage: HTMLImageElement | null = null
  let canvas: HTMLCanvasElement | null = null
  let startedStopped = false
  let wasPlaying = state.playing

  const dispatch = (type: AnimatedImagePlaybackEvent, event?: Event, trigger?: Element) => {
    const change = getAnimatedImagePlaybackChange(state.playing, type)
    if (!change) return
    if (type === 'reduced-motion-initial' && options.playing === undefined) {
      set('playing', change.playing)
    } else {
      context.change('playing', change.playing, { reason: change.reason, event, trigger })
    }
  }
  const actions: AnimatedImageRootActions = {
    play: () => dispatch('play'),
    pause: () => dispatch('pause'),
  }

  // An app that keeps `playing` under reduced motion has until the next task to refuse the stop.
  const releaseIfKept = () =>
    release.start(0, () => {
      if (state.playing && state.reducedMotion) set('sourceReleased', true)
    })

  const followMedia = (root: Element) => {
    const view = ownerWindow(root)
    const source = createMediaQuerySource(ANIMATED_IMAGE_REDUCED_MOTION_QUERY, {
      matchMedia: typeof view.matchMedia === 'function' ? view.matchMedia.bind(view) : undefined,
    })
    const read = (type: AnimatedImagePlaybackEvent | null) =>
      instance.batch(() => {
        const reduce = source.getSnapshot()
        set('reducedMotion', reduce)
        if (!reduce) return
        if (type) dispatch(type)
        releaseIfKept()
      })
    read(startedStopped ? null : 'reduced-motion-initial')
    startedStopped = true
    return source.subscribe(() => read('reduced-motion-change'))
  }

  /** Holds pixels only while stopped: a page can have many images. */
  const draw = () => {
    if (!canvas) return
    if (state.playing) {
      if (canvas.width) canvas.width = 0
      set('stillDrawn', false)
      return
    }
    if (!image || state.imageLoadingStatus !== 'loaded') return
    const { naturalWidth, naturalHeight, currentSrc, srcset: srcSet } = image
    const link = image.ownerDocument.createElement('a')
    const resolveUrl = (url: string) => {
      link.href = url
      return link.href
    }
    const density = getAnimatedImageDensity({ srcSet, currentSrc, naturalWidth, resolveUrl })
    const size = getAnimatedImageStillSize({ naturalWidth, naturalHeight, density })
    canvas.width = size.width
    canvas.height = size.height
    let drawn = false
    try {
      const surface = canvas.getContext('2d')
      // Always the first frame, wherever the animation is, also from another origin.
      surface?.drawImage(image, 0, 0, size.width, size.height)
      drawn = Boolean(surface)
    } catch {}
    set('stillDrawn', drawn)
  }
  const isGivenAnimation = () => image?.getAttribute('src') !== imagePart?.props.stillSrc
  const setStatus = (status: ImageLoadingStatus) => {
    set('imageLoadingStatus', status)
    // Browsers go on showing the last image while the next one loads.
    if (isGivenAnimation()) set('animationShown', true)
    else if (status !== 'loading') set('animationShown', false)
    draw()
    if (report(status)) {
      const props = instance.part('image' as never).props as
        | { onLoadingStatusChange?: (status: ImageLoadingStatus) => void }
        | undefined
      props?.onLoadingStatusChange?.(status)
    }
  }
  const readImage = () =>
    instance.batch(() => {
      if (image) setStatus(getRenderedImageStatus(image))
    })

  const check = () => {
    if (process.env.NODE_ENV === 'production') return
    checks.start(0, () => {
      const shown = image
      for (const message of getAnimatedImageWarnings({
        controlled: options.playing !== undefined,
        startsPlaying: options.defaultPlaying !== false,
        hasControl: controls.size > 0,
        controlFollowsImage:
          shown !== null &&
          Array.from(controls).some(
            (control) => shown.compareDocumentPosition(control) & DOCUMENT_POSITION_FOLLOWING,
          ),
        hasImage: shown !== null,
        hasAlt: Boolean(shown?.hasAttribute('alt')),
        hasStillSrc: Boolean(imagePart?.props.stillSrc),
        hasStill: instance.part('still' as never).props !== undefined,
      })) {
        warn(message)
      }
    })
  }

  return {
    press: (event, trigger) => dispatch('control-press', event, trigger),
    attachRoot(root) {
      let actionsRef: AnimatedImageOptions['actionsRef']
      const stopRef = instance.watch((tracker) => {
        const next = (instance.view(tracker).options as AnimatedImageOptions).actionsRef
        if (next === actionsRef) return
        if (actionsRef) actionsRef.current = null
        actionsRef = next
        if (actionsRef) actionsRef.current = actions
      })
      const stopPlaying = instance.watch((tracker) => {
        const { playing } = instance.view(tracker).state as AnimatedImageView
        if (playing === wasPlaying) return
        wasPlaying = playing
        if (playing) set('sourceReleased', true)
        draw()
      })
      const stopMedia = followMedia(root)
      check()
      return () => {
        stopMedia()
        stopPlaying()
        stopRef()
        if (actionsRef) actionsRef.current = null
        release.clear()
        checks.clear()
      }
    },
    attachPlayControl(element, key = '') {
      controls.add(element)
      check()
      const stop = observeTriggerText(element, (text) => {
        if (state.controlTexts[key] !== text) {
          set('controlTexts', { ...state.controlTexts, [key]: text })
        }
      })
      return () => {
        stop()
        controls.delete(element)
        const { [key]: _, ...rest } = state.controlTexts
        set('controlTexts', rest)
      }
    },
    attachImage(element, part) {
      image = element
      imagePart = part
      const readStillSrc = () => set('drawsStill', !part.props.stillSrc)
      readStillSrc()
      if (element !== lastImage) {
        lastImage = element
        set('stillDrawn', false)
        set('animationShown', isGivenAnimation())
      }
      readImage()
      check()
      const stopProps = part.watchProps?.(readStillSrc)
      const observer = new (ownerWindow(element).MutationObserver)(readImage)
      observer.observe(element, { attributeFilter: ['src', 'srcset', 'sizes'] })
      return () => {
        observer.disconnect()
        stopProps?.()
        if (image !== element) return
        image = null
        imagePart = null
        instance.batch(() => {
          set('drawsStill', false)
          set('imageLoadingStatus', 'idle')
        })
      }
    },
    attachStill(element) {
      canvas = element
      set('stillMounted', true)
      draw()
      return () => {
        if (canvas !== element) return
        canvas = null
        instance.batch(() => {
          set('stillMounted', false)
          set('stillDrawn', false)
        })
      }
    },
    settleImage: setStatus,
  }
}

// A renderer that keeps a destroyed instance (StrictMode) builds the api again: the parts stay.
const runtimes = new WeakMap<AnyInstance, AnimatedImageApi>()

const on = (flag: unknown) => (flag ? '' : undefined)

const rootState = (state: AnimatedImageView): AnimatedImageState => ({
  playing: state.playing,
  reducedMotion: state.reducedMotion,
})

const rootAttrs = {
  'data-playing': (state: AnimatedImageView) => on(state.playing),
  'data-reduced-motion': (state: AnimatedImageView) => on(state.reducedMotion),
}

/** Whether the Image is rendered in a `picture`, with the Source before it. */
export const hasAnimatedImagePicture = (props: { stillSrc?: string | undefined }) =>
  Boolean(props.stillSrc)

/**
 * AnimatedImage as a primitive: an `img` that a PlayControl (`pressable`, named by what a press
 * does) stops and plays. Stopped, the Image loads `stillSrc`, or its first frame is drawn on the
 * Still, a canvas over the `img`, which stays in the accessibility tree. With `stillSrc` the
 * renderer wraps the Image in the `picture` slot with the `source` before it, which shows the still
 * under reduced motion before any script runs and is gone once the image plays.
 */
export const animatedImagePrimitive = /* @__PURE__ */ definePrimitive({
  name: 'animated-image',
  options: animatedImageOptions,
  uses: [
    /* @__PURE__ */ pressable({
      slot: 'playControl',
      disabled: () => false,
      native: (_: unknown, props: { nativeButton?: boolean }) => props.nativeButton ?? true,
    }),
  ],
  state: (options) => ({
    imageLoadingStatus: 'idle' as ImageLoadingStatus,
    reducedMotion: false,
    drawsStill: false,
    animationShown: false,
    stillMounted: false,
    stillDrawn: false,
    sourceReleased:
      (options.playing ?? (options as { defaultPlaying?: boolean | undefined }).defaultPlaying) ===
      false,
    controlTexts: {} as Readonly<Record<string, string>>,
  }),
  api: (context): AnimatedImageApi => {
    let runtime = runtimes.get(context.instance)
    if (!runtime) {
      runtime = createAnimatedImageRuntime(context as never)
      runtimes.set(context.instance, runtime)
    }
    return runtime
  },
  slots: (slot) => ({
    root: slot({
      attrs: rootAttrs,
      bind: (el, part) => part.api.attachRoot(el),
      state: rootState,
    }),
    playControl: slot({
      props: {
        /** Tells the PlayControls of one Root apart. */
        key: /* @__PURE__ */ opt.value<string>({ internal: true }),
        nativeButton: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (for example, `<div>`).',
        }),
        'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
        'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
        /** The text of the children outside `aria-hidden` elements, which names the control. */
        text: /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        'aria-label': (state, options, props) =>
          getAnimatedImagePlayControlLabel({
            label: props['aria-label'],
            labelledBy: props['aria-labelledby'],
            text: state.controlTexts[props.key ?? ''] ?? props.text ?? '',
            labels: options.labels,
            playing: state.playing,
          }),
        'aria-labelledby': (_, __, props) => props['aria-labelledby'],
        'aria-describedby': /* @__PURE__ */ ref('image'),
        ...rootAttrs,
      },
      press: ({ el, api }, event) => api.press(event, el),
      bind: (el, part) => part.api.attachPlayControl(el, part.props.key),
      state: rootState,
    }),
    picture: slot({ attrs: { style: 'display:contents' } }),
    source: slot({
      props: { stillSrc: /* @__PURE__ */ opt.string({ internal: true }) },
      attrs: {
        media: ANIMATED_IMAGE_REDUCED_MOTION_QUERY,
        srcset: (_, __, props) => props.stillSrc && getAnimatedImageSrcSet(props.stillSrc),
      },
      present: (state, _, props) => Boolean(props.stillSrc) && !state.sourceReleased,
      instant: true,
    }),
    image: slot({
      props: {
        stillSrc: /* @__PURE__ */ opt.string({
          doc: 'The URL of a still image, shown while stopped. The animation is then not downloaded until it\nplays, and nothing moves under reduced motion before the page has hydrated. Without it, the\nfirst frame is drawn on the Still.',
        }),
        src: /* @__PURE__ */ opt.string({ required: true, doc: 'The URL of the animated image.' }),
        srcSet: /* @__PURE__ */ opt.string({ internal: true }),
        sizes: /* @__PURE__ */ opt.string({ internal: true }),
        onLoadingStatusChange: /* @__PURE__ */ opt.callback<(status: ImageLoadingStatus) => void>({
          doc: 'Event handler called when the loading status of the shown image changes.',
        }),
      },
      attrs: {
        'data-loading': (state) => on(state.imageLoadingStatus === 'loading'),
        'data-error': (state) => on(state.imageLoadingStatus === 'error'),
        style: (state) => (isAnimatedImageHidden(state) ? 'opacity:0' : undefined),
        // Last: Safari and Firefox fetch as soon as `src` lands and ignore a later `srcset`.
        sizes: (state, _, props) => getAnimatedImageSource(props, state.playing).sizes,
        srcset: (state, _, props) => getAnimatedImageSource(props, state.playing).srcSet,
        src: (state, _, props) => getAnimatedImageSource(props, state.playing).src,
      },
      on: {
        load: (_, { api }) => api.settleImage('loaded'),
        error: (_, { api }) => api.settleImage('error'),
      },
      bind: (el, part) => part.api.attachImage(el as HTMLImageElement, part),
      state: (state): AnimatedImageImageState => ({
        playing: state.playing,
        imageLoadingStatus: state.imageLoadingStatus,
      }),
    }),
    still: slot({
      attrs: {
        'aria-hidden': 'true',
        'data-visible': (state) => on(isAnimatedImageStillVisible(state)),
        style: (state) =>
          isAnimatedImageStillVisible(state)
            ? 'pointer-events:none'
            : 'pointer-events:none;visibility:hidden',
      },
      present: (state) => state.drawsStill && state.imageLoadingStatus !== 'error',
      instant: true,
      bind: (el, part) => part.api.attachStill(el as HTMLCanvasElement),
      state: (state): AnimatedImageStillState => ({
        visible: isAnimatedImageStillVisible(state),
      }),
    }),
  }),
})

/** The element each part renders as; `picture` and `source` are rendered by the Image. */
export const animatedImageTags = {
  root: 'div',
  playControl: 'button',
  picture: 'picture',
  source: 'source',
  image: 'img',
  still: 'canvas',
} as const

const ROOT_ATTRIBUTES = {
  'data-playing': 'Present while the image is animated.',
  'data-reduced-motion': 'Present while the user asks for reduced motion.',
}

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const animatedImageDocs = {
  component: 'AnimatedImage',
  source: 'packages/ui-dom/src/animated-image.ts',
  parts: {
    Root: {
      slot: 'root',
      export: 'AnimatedImageRoot',
      description:
        'Groups an animated image with the control that stops it. Position it, so the PlayControl and\nthe Still can lie over the Image.\nRenders a `<div>` element.',
      options: true,
      props: {
        defaultPlaying: {
          description:
            'Whether the image is animated when the component is initially rendered. Under\n`prefers-reduced-motion: reduce` it starts stopped.',
        },
        onPlayingChange: {
          type: '((playing: boolean, eventDetails: AnimatedImageRootPlayingChangeEventDetails) => void)',
          description: 'Event handler called when the image is stopped or played.',
        },
        labels: { type: 'Partial<AnimatedImageLabels>' },
        actionsRef: { type: 'React.RefObject<AnimatedImageRootActions | null>' },
      },
      attributes: ROOT_ATTRIBUTES,
    },
    PlayControl: {
      slot: 'playControl',
      export: 'AnimatedImagePlayControl',
      accepted: ['aria-label', 'aria-labelledby'],
      description:
        'Stops and plays the image; named by what pressing it does and described by the Image. Place it\nbefore the Image.\nRenders a `<button>` element.',
      attributes: ROOT_ATTRIBUTES,
    },
    Image: {
      slot: 'image',
      export: 'AnimatedImageImage',
      accepted: ['srcSet', 'sizes'],
      description:
        'The animated image. Give it an `alt`, empty when it is decorative.\nRenders an `<img>` element, inside a `<picture>` when `stillSrc` is set.',
      props: {
        onLoadingStatusChange: { type: '((status: ImageLoadingStatus) => void)' },
      },
      attributes: {
        'data-loading': 'Present while the image is loading.',
        'data-error': 'Present when the image failed to load.',
      },
    },
    Still: {
      slot: 'still',
      export: 'AnimatedImageStill',
      description:
        'The first frame of the Image, over it while it is stopped. Rendered only when the Image has no\n`stillSrc`, and hidden from assistive technology. Give it the box, `object-fit` and\n`object-position` of the Image.\nRenders a `<canvas>` element.',
      attributes: {
        'data-visible': 'Present while the still is shown.',
      },
    },
  },
}

export const animatedImageTree: PartTree = {
  component: 'AnimatedImage',
  root: {
    part: 'Root',
    options: true,
    children: [
      { part: 'PlayControl' },
      {
        part: 'Image',
        props: { alt: 'A cat on a keyboard' },
        bind: { src: 'src', stillSrc: 'stillSrc' },
      },
      { part: 'Still' },
    ],
  },
}
