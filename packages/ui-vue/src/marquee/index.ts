import {
  defineComponent,
  getCurrentInstance,
  h,
  inject,
  onMounted,
  onUpdated,
  provide,
  watch,
} from 'vue'
import type { InjectionKey, VNode } from 'vue'
import { MARQUEE_CSS } from '@hamur/ui-core'
import type {
  MarqueeLabels,
  MarqueeOrientation,
  MarqueePlayingChangeEventDetails,
  MarqueePlayingChangeReason,
  MarqueeRootActions,
} from '@hamur/ui-core'
import { getMarqueeCopies, marqueePrimitive, marqueeTags } from '@hamur/ui-dom/marquee'
import type { MarqueeApi } from '@hamur/ui-dom/marquee'
import { useCSPContext } from '../csp-provider'
import { useDirection } from '../direction'
import { labelledLife } from '../labelledLife'
import { createParts, useOption } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'

export interface MarqueeRootState {
  /** Whether the motion is on. */
  playing: boolean
  /** Whether the motion is on but held by hover or a touch press. */
  paused: boolean
  /** The motion axis. */
  orientation: MarqueeOrientation
  /** Whether the content moves toward the inline end (or the block end). */
  reverse: boolean
  /** Whether the content does not fit in the Viewport. */
  overflowing: boolean
  /** Whether a finite `loopCount` has run. */
  completed: boolean
  /** Whether the user asks for reduced motion. */
  reducedMotion: boolean
}
export type MarqueePlayControlState = MarqueeRootState
export type MarqueeViewportState = MarqueeRootState
export type MarqueeContentState = MarqueeRootState

export type MarqueeRootPlayingChangeEventReason = MarqueePlayingChangeReason
export type MarqueeRootPlayingChangeEventDetails = MarqueePlayingChangeEventDetails
export type MarqueeRootLabels = MarqueeLabels
export type { MarqueeRootActions }

const DATA_ATTRIBUTES = {
  /** Indicates the motion axis. */
  orientation: 'data-orientation',
  /** Present while the motion is on. */
  playing: 'data-playing',
  /** Present while the motion is on but held by hover or a touch press. */
  paused: 'data-paused',
  /** Present when the content moves toward the inline end (or the block end). */
  reverse: 'data-reverse',
  /** Present while the content does not fit in the Viewport. */
  overflowing: 'data-overflowing',
  /** Present once a finite `loopCount` has run. */
  completed: 'data-completed',
  /** Present while the user asks for reduced motion. */
  reducedMotion: 'data-reduced-motion',
} as const

export const MarqueeRootDataAttributes = DATA_ATTRIBUTES
export const MarqueePlayControlDataAttributes = DATA_ATTRIBUTES
export const MarqueeViewportDataAttributes = DATA_ATTRIBUTES
export const MarqueeContentDataAttributes = {
  ...DATA_ATTRIBUTES,
  /** The position of the Content: 0 for the original, 1 to n for the copies. */
  index: 'data-index',
  /** Present on each copy of the content. */
  copy: 'data-copy',
} as const
export const MarqueeViewportCssVars = {
  /** The duration of one pass, in seconds; `0s` before the first measurement. */
  duration: '--marquee-duration',
  /** The Viewport's gap on the motion axis, in pixels. */
  gap: '--marquee-gap',
  /** The end of the keyframe for the axis and the direction. */
  translate: '--marquee-translate',
} as const

const LTR = { rtl: false }
const RTL = { rtl: true }

const selectSnapshot = (state: { snapshot: unknown }) => state.snapshot
const selectPlaying = (state: { playing: unknown }) => state.playing

/**
 * The text direction reaches the primitive as its `renderer`. The style renders before the Root, as
 * React hoists it, the controller syncs after every commit, after a change of any prop and of the
 * direction, and the Root renders again for the snapshot and `playing`. It binds once mounted: the
 * Viewport and the Content have registered by then.
 */
const marqueeRoot: RootCapability = {
  props: {},
  late: true,
  detached: { outside: true },
  before() {
    const direction = useDirection()
    return () => ({ renderer: direction.value === 'rtl' ? RTL : LTR })
  },
  setup(instance, props, _attrs, expose) {
    const direction = useDirection()
    const csp = useCSPContext()
    const snapshot = useOption(instance, selectSnapshot)
    const playing = useOption(instance, selectPlaying)
    const sync = () => (instance.api as unknown as MarqueeApi).sync()
    onMounted(sync)
    onUpdated(sync)
    watch(() => [...Object.values(props), direction.value], sync, { flush: 'post' })
    let root: Element | undefined
    expose({
      get $el() {
        return root ?? null
      },
    })
    return {
      attrs(rest) {
        void snapshot.value
        void playing.value
        return rest
      },
      after: () => [],
      start: () => {
        const { nonce, disableStyleElements } = csp.value
        return disableStyleElements ? [] : [h('style', { '^nonce': nonce }, MARQUEE_CSS)]
      },
      element: (element) => void (root = element),
    }
  },
}

const controlBase = labelledLife({ slot: 'playControl' })
/** A PlayControl with a visible name takes no generated `aria-label`; `rootRef` is its element. */
const playControlLife: PartLife = (instance, props, attrs, element, expose) => {
  const own = controlBase(instance, props, attrs, element, expose)!
  expose?.({
    rootRef: {
      get current() {
        return (element() as HTMLElement | undefined) ?? null
      },
    },
  })
  return own
}

const CopyKey: InjectionKey<number> = Symbol('MarqueeContentCopy')

/** One copy of the Content: the part renders as the copy `index`, which it reads from here. */
const ContentCopy = /* @__PURE__ */ defineComponent({
  name: 'MarqueeContentCopy',
  inheritAttrs: false,
  props: { index: { type: Number, required: true } },
  setup(props, { attrs, slots }) {
    provide(CopyKey, props.index)
    return () => h(parts.Content, attrs, slots)
  },
})

/**
 * The original is the part itself, at `index` 0; each copy after it is the part again in a
 * `ContentCopy`, rendered after the original and calling the same slot.
 */
const contentLife: PartLife = (instance, props, attrs) => {
  const index = inject(CopyKey, 0)
  const vm = getCurrentInstance()
  const copies = useOption(instance, getMarqueeCopies)
  return {
    props: new Proxy(props, {
      get: (target, name) => (name === 'index' ? index : target[name as string]),
    }),
    ...(index === 0 && {
      after: () => {
        const items: VNode[] = []
        for (let copy = 1; copy <= (copies.value as number); copy += 1) {
          items.push(
            h(
              ContentCopy,
              {
                ...attrs,
                className: props.className,
                style: props.style,
                render: props.render,
                index: copy,
                key: copy,
              },
              vm?.slots,
            ),
          )
        }
        return items
      },
    }),
  }
}

const parts = createParts(
  marqueePrimitive,
  marqueeTags,
  marqueeRoot,
  { playControl: playControlLife, content: contentLife },
  true,
)

/**
 * Groups all parts of the marquee: content that scrolls on its own, in a loop, with a control
 * that stops it. Renders a `<div>` element.
 */
export const MarqueeRoot = parts.Root

/**
 * Starts and stops the motion; named by what pressing it does. Place it before the Viewport.
 * Renders a `<button>` element.
 */
export const MarqueePlayControl = parts.PlayControl

/**
 * The box that clips the moving content on its axis. Its CSS `gap` is the space between copies.
 * Renders a `<div>` element.
 */
export const MarqueeViewport = parts.Viewport

/**
 * The moving content, drawn once and then once more per copy needed to fill the Viewport; the
 * copies are hidden from assistive technology and left out of the tab order. The default slot is
 * called once per copy.
 * Renders a `<div>` element.
 */
export const MarqueeContent = parts.Content

export const Marquee = {
  Root: MarqueeRoot,
  PlayControl: MarqueePlayControl,
  Viewport: MarqueeViewport,
  Content: MarqueeContent,
}
