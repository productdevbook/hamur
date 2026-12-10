import {
  createAvatarStatusChangeFilter,
  getAvatarImageTransitionStatus,
  isAvatarFallbackVisible,
} from '@hamur/ui-core/avatar'
import type { ImageLoadingStatus } from '@hamur/ui-core/avatar'
import { definePrimitive, defineOptions, opt } from '@hamur/ui-core/primitive/index'
import type { AnyInstance, Context, StateView } from '@hamur/ui-core/primitive/index'
import { getTarget } from '@hamur/ui-utils/shadowDom'
import { createAnimationsFinished } from './popups/animations'
import { Frame, Timeout } from './popups/timeout'
import type { PartTree } from '@hamur/ui-core/primitive/index'

export interface ImagePreloadOptions {
  src?: string | undefined
  srcSet?: string | undefined
  sizes?: string | undefined
  crossOrigin?: string | null | undefined
  referrerPolicy?: string | undefined
}

/** The status of an image that has finished loading (or failing). */
export function getCompleteImageStatus(image: HTMLImageElement): 'loaded' | 'error' {
  return image.naturalWidth > 0 ? 'loaded' : 'error'
}

/**
 * The status of an image that is already in the document, for `keepMounted`: its `load` event may
 * have fired before anything listened (cached images, loads completed before hydration).
 */
export function getRenderedImageStatus(image: HTMLImageElement): 'loading' | 'loaded' | 'error' {
  return image.complete ? getCompleteImageStatus(image) : 'loading'
}

/**
 * Preloads an image off-screen and reports `loading`, then `loaded` or `error`. A cached, decoded
 * image reports its final status straight away. Returns the function that stops reporting.
 */
export function preloadImage(
  options: ImagePreloadOptions,
  onStatus: (status: ImageLoadingStatus) => void,
): () => void {
  const { src, srcSet, sizes, crossOrigin, referrerPolicy } = options

  if (!src && !srcSet) {
    onStatus('error')
    return () => {}
  }

  let active = true
  const report = (status: ImageLoadingStatus) => () => {
    if (active) {
      onStatus(status)
    }
  }

  const image = new window.Image()
  onStatus('loading')
  // Assigned, not listened: test doubles of `Image` drive `onload` and `onerror`.
  // oxlint-disable-next-line unicorn/prefer-add-event-listener
  image.onload = report('loaded')
  // oxlint-disable-next-line unicorn/prefer-add-event-listener
  image.onerror = report('error')
  if (referrerPolicy) {
    image.referrerPolicy = referrerPolicy as ReferrerPolicy
  }
  image.crossOrigin = (crossOrigin as string | null | undefined) ?? null
  if (sizes) {
    image.sizes = sizes
  }
  if (srcSet) {
    image.srcset = srcSet
  }
  if (src) {
    image.src = src
  }

  // Fast path for cached/decoded images.
  if (image.complete) {
    onStatus(getCompleteImageStatus(image))
  }

  return () => {
    active = false
  }
}

type AvatarTransitionStatus = 'starting' | 'ending' | undefined

const avatarState = () => ({
  imageLoadingStatus: 'idle' as ImageLoadingStatus,
  /** Whether the image renders without `keepMounted`: from its load until its exit ends. */
  imageMounted: false,
  transitionStatus: undefined as AvatarTransitionStatus,
  /** Whether the Fallback's `delay` has passed (or it rendered with none). */
  delayPassed: false,
})

type AvatarView = StateView<ReturnType<typeof avatarState>>

const imageProps = /* @__PURE__ */ defineOptions({
  src: /* @__PURE__ */ opt.string({ doc: 'The image source, written after every other prop.' }),
  srcSet: /* @__PURE__ */ opt.string({ doc: 'The responsive sources, written before `src`.' }),
  sizes: /* @__PURE__ */ opt.string({ doc: 'The sizes of `srcSet`, written before it.' }),
  crossOrigin: /* @__PURE__ */ opt.value<'' | 'anonymous' | 'use-credentials' | undefined>(),
  referrerPolicy: /* @__PURE__ */ opt.value<ReferrerPolicy | undefined>(),
  keepMounted: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the image element stays mounted and loads in place instead of being preloaded.',
  }),
  onLoadingStatusChange: /* @__PURE__ */ opt.callback<(status: ImageLoadingStatus) => void>({
    doc: 'Callback fired when the loading status changes.',
  }),
})

const fallbackProps = /* @__PURE__ */ defineOptions({
  delay: /* @__PURE__ */ opt.number({
    default: 0,
    doc: 'How long to wait before showing the fallback. Specified in milliseconds.',
  }),
})

export interface AvatarApi {
  /**
   * The Image's work for the props it last rendered with: the off-screen preload, or with
   * `keepMounted` the rendered element's status. Returns its stop. A renderer runs it once the
   * Image is mounted and again when a source prop, `keepMounted` or its `render` element changes.
   */
  image(): () => void
  /** The Image part is in the page; returns its unmount, which sets the status back to `idle`. */
  mountImage(): () => void
  /**
   * The Fallback's `delay`, from the props it last rendered with; returns its stop. A renderer runs
   * it once the Fallback is mounted and again when `delay` changes.
   */
  fallback(): () => void
  /** Writes the image's loading status, which the three parts read. */
  setStatus(status: ImageLoadingStatus): void
  /** The Image's element (its `bind`); returns the detach. */
  attachImage(element: HTMLImageElement): () => void
  /**
   * The Root's element (its `bind`); returns the detach. A `keepMounted` image whose element is not
   * attached (a `render` that drops the ref) reports its `load` and `error` through it.
   */
  attachRoot(element: Element): () => void
}

const NOOP = () => {}

interface AvatarRuntime {
  readonly api: AvatarApi
  destroy(): void
}

/**
 * The image's status, its enter and exit, the reports to `onLoadingStatusChange` and the
 * Fallback's delay. The status reported last stays silent, so a swap between two loaded images
 * reports nothing; the exit waits for the element's animations unless it stays mounted.
 */
function createAvatarRuntime(context: Context<{}, ReturnType<typeof avatarState>>): AvatarRuntime {
  const { instance } = context
  const state = context.state as unknown as AvatarView
  const propsOf = (slot: 'image' | 'fallback') =>
    (instance.part(slot as never).props ?? {}) as Record<string, any>
  const set = context.set as (key: string, value: unknown) => void
  const frame = new Frame()
  const delay = new Timeout()
  let element: HTMLImageElement | null = null
  let checked = false
  const exit = createAnimationsFinished({ getElement: () => element })
  const report = createAvatarStatusChangeFilter()
  const settle = () =>
    instance.batch(() => {
      set('imageMounted', false)
      set('transitionStatus', undefined)
    })
  const setStatus = (status: ImageLoadingStatus) => set('imageLoadingStatus', status)

  const transition = (status: ImageLoadingStatus) => {
    const { imageMounted, transitionStatus } = state
    if (status === 'idle') {
      frame.cancel()
      exit.cancel()
      checked = false
      settle()
    } else if (status === 'loaded') {
      if (transitionStatus === 'ending') {
        exit.cancel()
        set('transitionStatus', undefined)
      } else if (!imageMounted) {
        set('imageMounted', true)
        set('transitionStatus', 'starting')
        frame.request(() => set('transitionStatus', undefined))
      }
    } else if (imageMounted && transitionStatus !== 'ending') {
      frame.cancel()
      if (propsOf('image').keepMounted || !element) {
        settle()
      } else {
        set('transitionStatus', 'ending')
        exit.run(settle)
      }
    }
  }

  // With `keepMounted` the status comes from the rendered element, whose `load` event may have
  // fired already; an image complete at the first check mounts without entering again.
  const check = () => {
    if (!element) return
    const status = getRenderedImageStatus(element)
    instance.batch(() => {
      if (!checked && status === 'loaded') set('imageMounted', true)
      checked = true
      setStatus(status)
    })
  }

  const onRootLoad = (event: Event) => {
    const target = getTarget(event) as Element | null
    if (element || target?.localName !== 'img' || !propsOf('image').keepMounted) return
    setStatus(event.type === 'load' ? 'loaded' : 'error')
  }

  let last = state.imageLoadingStatus
  const stop = instance.watch((tracker) => {
    const status = (instance.view(tracker).state as unknown as AvatarView).imageLoadingStatus
    if (status !== last) {
      last = status
      transition(status)
      if (report(status)) propsOf('image').onLoadingStatusChange?.(status)
    }
  })

  const api: AvatarApi = {
    image() {
      const props = propsOf('image')
      if (props.keepMounted) {
        check()
        return NOOP
      }
      return instance.batch(() => preloadImage(props, setStatus))
    },
    mountImage: () => () => setStatus('idle'),
    fallback() {
      const ms = propsOf('fallback').delay as number
      if (ms <= 0) {
        set('delayPassed', true)
        return NOOP
      }
      delay.start(ms, () => set('delayPassed', true))
      return delay.clear
    },
    setStatus,
    attachImage(el) {
      element = el
      if (propsOf('image').keepMounted) check()
      return () => {
        if (element === el) element = null
      }
    },
    attachRoot(el) {
      // `load` and `error` do not bubble; the capture phase still passes the Root.
      el.addEventListener('load', onRootLoad, true)
      el.addEventListener('error', onRootLoad, true)
      return () => {
        el.removeEventListener('load', onRootLoad, true)
        el.removeEventListener('error', onRootLoad, true)
      }
    },
  }
  return {
    api,
    destroy() {
      stop()
      frame.cancel()
      exit.cancel()
      delay.clear()
    },
  }
}

// An instance destroyed and kept again in the same task (React's StrictMode, `<Activity>`) keeps
// its runtime: the parts' effects run again before the root keeps it, on the destroyed instance.
const runtimes = new WeakMap<AnyInstance, AvatarRuntime>()
function release(instance: AnyInstance, runtime: AvatarRuntime) {
  queueMicrotask(() => {
    if (runtimes.get(instance) !== runtime) return
    if (instance.destroyed) {
      runtimes.delete(instance)
      runtime.destroy()
    } else {
      instance.own(() => release(instance, runtime))
    }
  })
}

const on = (flag: unknown) => (flag ? '' : undefined)

/**
 * Avatar as a primitive (01 · The primitive): a root, an image shown once it has loaded and a
 * fallback shown until then, after its `delay`. The image's status is the instance's, so the
 * three parts read one value. The Image and Fallback are the `avatar` capability's slots: the
 * renderer runs `image()`, `mountImage()` and `fallback()` over each part's life, and the runtime
 * writes the image's enter and exit as state, not the binding runtime's presence.
 */
export const avatarPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'avatar',
  uses: [{ name: 'avatar', capability: { name: 'avatar', slots: ['image', 'fallback'] } }],
  state: avatarState,
  api: (context): AvatarApi => {
    const { instance } = context
    let runtime = runtimes.get(instance)
    if (!runtime) runtimes.set(instance, (runtime = createAvatarRuntime(context)))
    const kept = runtime
    context.own(() => release(instance, kept))
    return runtime.api
  },
  slots: (slot) => ({
    root: slot({
      bind: (el, { api }) => api.attachRoot(el),
      state: (state) => ({ imageLoadingStatus: state.imageLoadingStatus }),
    }),
    image: slot({
      props: imageProps,
      attrs: {
        'data-loading': (state, _, props) =>
          on(props.keepMounted && state.imageLoadingStatus === 'loading'),
        'data-error': (state, _, props) =>
          on(props.keepMounted && state.imageLoadingStatus === 'error'),
        // Until the image is displayable the fallback owns the accessible name.
        'aria-hidden': (state, _, props) =>
          props.keepMounted && state.imageLoadingStatus !== 'loaded' ? 'true' : undefined,
        'data-starting-style': (state) => on(state.transitionStatus === 'starting'),
        'data-ending-style': (state, _, props) =>
          on(!props.keepMounted && state.transitionStatus === 'ending'),
        crossOrigin: (_, __, props) => props.crossOrigin,
        referrerPolicy: (_, __, props) => props.referrerPolicy,
        // Last: Safari and Firefox fetch as soon as `src` lands and ignore a later `srcSet`.
        sizes: (_, __, props) => props.sizes,
        srcSet: (_, __, props) => props.srcSet,
        src: (_, __, props) => props.src,
      },
      on: {
        load: (_, { api, props }) => {
          if (props.keepMounted) api.setStatus('loaded')
        },
        error: (_, { api, props }) => {
          if (props.keepMounted) api.setStatus('error')
        },
      },
      present: (state, _, props) => Boolean(props.keepMounted) || state.imageMounted,
      bind: (el, { api }) => api.attachImage(el as HTMLImageElement),
      state: (state, _, props) => ({
        imageLoadingStatus: state.imageLoadingStatus,
        transitionStatus: getAvatarImageTransitionStatus(
          Boolean(props.keepMounted),
          state.transitionStatus,
        ),
      }),
    }),
    fallback: slot({
      props: fallbackProps,
      present: (state, _, props) =>
        isAvatarFallbackVisible(state.imageLoadingStatus, props.delay, state.delayPassed),
      state: (state) => ({ imageLoadingStatus: state.imageLoadingStatus }),
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const avatarTags = { root: 'span', image: 'img', fallback: 'span' } as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const avatarDocs = {
  component: 'Avatar',
  source: 'packages/ui-dom/src/avatar.ts',
  parts: {
    Fallback: {
      slot: 'fallback',
      export: 'AvatarFallback',
      description:
        'Rendered when the image fails to load or when no image is provided.\nRenders a `<span>` element.',
      attributes: {},
    },
    Image: {
      slot: 'image',
      export: 'AvatarImage',
      description: 'The image to be displayed in the avatar.\nRenders an `<img>` element.',
      attributes: {
        'data-loading': 'Present while the image is loading.',
        'data-error': 'Present when the image failed to load.',
        'data-starting-style': 'Present when the image begins animating in.',
        'data-ending-style': 'Present when the image is animating out.',
      },
      accepted: ['src', 'srcSet', 'sizes', 'crossOrigin', 'referrerPolicy'],
      props: {
        onLoadingStatusChange: {
          type: '((status: ImageLoadingStatus) => void)',
        },
        keepMounted: {
          description:
            'Whether the image element stays mounted and loads in place instead of being preloaded.\nSupports `loading="lazy"` and optimized image components such as `next/image`.',
        },
        render: {
          type: 'React.ReactElement<unknown, string | React.JSXElementConstructor<any>> | ComponentRenderFn<React.DetailedHTMLProps<React.ImgHTMLAttributes<HTMLImageElement>, HTMLImageElement>, AvatarImageState>',
        },
      },
      omit: ['src', 'srcSet', 'sizes', 'crossOrigin', 'referrerPolicy'],
    },
    Root: {
      slot: 'root',
      export: 'AvatarRoot',
      description:
        "Displays a user's profile picture, initials, or fallback icon.\nRenders a `<span>` element.",
      options: true,
      attributes: {},
    },
  },
}

export const avatarTree: PartTree = {
  component: 'Avatar',
  root: {
    part: 'Root',
    children: [
      { part: 'Image', bind: { src: 'src' }, props: { alt: 'Ada Lovelace' } },
      { part: 'Fallback', when: 'fallback', bind: { delay: 'delay' }, children: ['AL'] },
    ],
  },
}
