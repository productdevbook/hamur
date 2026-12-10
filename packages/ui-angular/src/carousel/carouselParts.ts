import {
  ElementRef,
  afterEveryRender,
  booleanAttribute,
  computed,
  effect,
  inject,
  numberAttribute,
  untracked,
} from '@angular/core'
import type { Signal, Type } from '@angular/core'
import { getCarouselValueText } from '@hamur/ui-core'
import type { CarouselSlidesPerMove } from '@hamur/ui-core'
import { getCarouselPrehydrationScript } from '@hamur/ui-dom'
import { carouselPrimitive, getCarouselPages, getCarouselStateModel } from '@hamur/ui-dom/carousel'
import type { CarouselApi, CarouselStateView } from '@hamur/ui-dom/carousel'
import { injectDefaultInputs } from '../internals/defaultInputs'
import { useContent } from '../internals/content'
import { injectDirection } from '../internals/direction'
import { useDisabledGuard } from '../internals/disabledGuard'
import { createBaseUiId } from '../internals/ids'
import { injectModel } from '../internals/instanceModel'
import { useObservedAttribute } from '../internals/labelableHooks'
import { usePrehydrationScript } from '../internals/prehydration'
import { injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { injectSsrState } from '../internals/ssr'

interface Owner {
  [member: string]: any
}
/** The inputs of `CarouselRoot` that a wrapping directive can give a default. */
export interface CarouselRootDefaultInputs {
  mouseDrag?: boolean
}

/** A page of the TabList's `children` function. */
export interface CarouselTabListPage {
  /** The page, 0-based. */
  index: number
  /** The first slide of the page. */
  start: number
  /** The last slide of the page. */
  end: number
}

/** `{ value, page, pageCount }` of the Value. */
export interface CarouselValueValues {
  /** The current slide, 0-based. */
  value: number
  /** The current page, 0-based. */
  page: number
  /** The number of pages. */
  pageCount: number
}

const booleanOr = (fallback: boolean) => (value: unknown) =>
  value === undefined ? fallback : booleanAttribute(value)

export const toOptionalNumber = (value: unknown) =>
  value === undefined || value === null || value === '' ? undefined : Number(value)
export const toOptionalBoolean = (value: unknown) =>
  value === undefined || value === null ? undefined : booleanAttribute(value)
export const toNativeButton = booleanOr(true)
export const toFocusableWhenDisabled = booleanOr(true)
export const toActivateOnFocus = booleanOr(true)
export const toLoopFocus = booleanOr(true)
export const toPage = (value: unknown) => numberAttribute(value)
export const toOrientation = (value: 'horizontal' | 'vertical' | undefined) => value ?? 'horizontal'
export const toAlign = (value: 'start' | 'center' | 'end' | undefined) => value ?? 'start'
export const toSnapType = (value: 'mandatory' | 'proximity' | undefined) => value ?? 'mandatory'
export const toOffscreenSlides = (value: 'inert' | 'interactive' | undefined) => value ?? 'inert'
export const toScrollBehavior = (value: 'smooth' | 'instant' | undefined) => value ?? 'smooth'
export const toSlidesPerMove = (value: unknown): CarouselSlidesPerMove =>
  value === undefined || value === null || value === 'auto' ? 'auto' : Number(value)
export const toAutoplayInterval = (value: unknown) =>
  value === undefined || value === null || value === '' ? 5000 : Number(value)

export const injectDefaults = (owner: object) =>
  injectDefaultInputs<CarouselRootDefaultInputs>(owner.constructor as Type<unknown>)

const api = (root: Parameters<typeof instanceOf>[0]) => () =>
  instanceOf(root).api as unknown as CarouselApi

/** The names the template wrote: `aria-label` as written, `aria-labelledby` as it is bound. */
function injectNaming(host: HTMLElement) {
  const labelledBy = useObservedAttribute(host, 'aria-labelledby')
  return (authored: Record<string, string> = {}) => ({
    'aria-label': authored['aria-label'],
    'aria-labelledby': labelledBy() ?? authored['aria-labelledby'],
  })
}

/** Whether the template gave the host content of its own, read once when the part first renders. */
const injectOwnContent = (host: HTMLElement) => {
  let own: boolean | undefined
  return () => (own ??= host.childNodes.length > 0)
}

const LTR = { rtl: false }
const RTL = { rtl: true }

/**
 * The Root's side the primitive leaves to the renderer: the direction, and the controller's
 * alignment, rotation and checks after every render once the Root is bound.
 */
export function injectCarouselRoot(owner: Owner): PartHooks {
  const root = injectRoot(carouselPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const direction = injectDirection()
  const defaults = injectDefaults(owner)
  const naming = injectNaming(host)
  let ready = false
  if (!injectSsrState().server) {
    afterEveryRender({
      read: () => {
        if (ready) api(root)().sync()
      },
    })
  }
  return {
    root,
    late: true,
    options: () => ({
      mouseDrag: owner.mouseDrag() ?? defaults.mouseDrag,
      renderer: direction() === 'rtl' ? RTL : LTR,
    }),
    props: naming,
    bound() {
      ready = true
      api(root)().sync()
      return () => {
        ready = false
      }
    },
  }
}

/** The Viewport; its prehydration script is the next sibling on the server, kept by the hydrating render. */
export function injectCarouselViewport(owner: Owner): PartHooks {
  const root = injectRoot(carouselPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const ssr = injectSsrState()
  usePrehydrationScript(
    host,
    () => {
      const { value } = instanceOf(root).state as CarouselStateView
      const { orientation, align } = root.options!() as {
        orientation: 'horizontal' | 'vertical'
        align: 'start' | 'center' | 'end'
      }
      return getCarouselPrehydrationScript({ index: value, orientation, align })
    },
    () => owner.renderBeforeHydration(),
  )
  if (!ssr.server) {
    // The render that hydrates keeps the server's script.
    const restore = effect(() => {
      restore.destroy()
      if (!untracked(owner.renderBeforeHydration)) return
      const script = host.parentNode ? ssr.takeServerScript(host.parentNode) : null
      if (script && host.parentNode) host.parentNode.insertBefore(script, host.nextSibling)
    })
  }
  return {}
}

/** A Slide is a part of its own key: the id its Tabs name, and where the Root counts it. */
export function injectCarouselSlide(_owner: Owner): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const key = createBaseUiId().replace(/^base-ui-/, '')
  const naming = injectNaming(host)
  return { props: (authored) => ({ key, ...naming(authored) }) }
}

/** Previous and Next keep the focus while disabled, and a name of their own or content replaces the generated one. */
export function injectCarouselControl(owner: Owner): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const naming = injectNaming(host)
  const ownContent = injectOwnContent(host)
  useDisabledGuard(
    host,
    () => Boolean(owner.state().disabled),
    () => untracked(owner.focusableWhenDisabled),
  )
  return { props: (authored) => ({ ...naming(authored), hasChildren: ownContent() }) }
}

export function injectCarouselAutoplayControl(_owner: Owner): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const naming = injectNaming(host)
  const ownContent = injectOwnContent(host)
  return { props: (authored) => ({ ...naming(authored), hasChildren: ownContent() }) }
}

/** The pages, one Tab each, as a signal. */
export function injectCarouselPages(): Signal<readonly CarouselTabListPage[]> {
  const model = injectModel(injectRoot(carouselPrimitive), (state, options) =>
    getCarouselPages(state as CarouselStateView, options),
  )
  return computed(() =>
    model().value.map((page) => ({ index: page.index, start: page.start, end: page.end })),
  )
}

export function injectCarouselTabList(owner: Owner): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const naming = injectNaming(host)
  const pages = injectCarouselPages()
  useContent(
    host,
    () => {
      const children = owner.children()
      return typeof children === 'function'
        ? pages().map((page) => children(page, page.index))
        : null
    },
    () => typeof owner.children() === 'function',
  )
  return { props: naming }
}

export function injectCarouselTab(owner: Owner): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const naming = injectNaming(host)
  const ownContent = injectOwnContent(host)
  useDisabledGuard(
    host,
    () => untracked(owner.disabled),
    () => true,
    { passKeys: true },
  )
  return { props: (authored) => ({ ...naming(authored), hasChildren: ownContent() }) }
}

/** `{ value, page, pageCount }` as a signal. */
export function injectCarouselValues(): Signal<CarouselValueValues> {
  const model = injectModel(injectRoot(carouselPrimitive), (state, options) => {
    const current = getCarouselStateModel(state as CarouselStateView, options)
    return { value: current.value, page: current.page, pageCount: current.pageCount }
  })
  return computed(() => model().value, {
    equal: (a, b) => a.value === b.value && a.page === b.page && a.pageCount === b.pageCount,
  })
}

/** The page as text, a function's result or the content the template gives. */
export function injectCarouselValue(owner: Owner): PartHooks {
  const root = injectRoot(carouselPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const model = injectModel(root, (state, options) => {
    const current = getCarouselStateModel(state as CarouselStateView, options)
    return {
      values: { value: current.value, page: current.page, pageCount: current.pageCount },
      text: getCarouselValueText(current.labels, current.page, current.pageCount),
    }
  })
  const ownContent = injectOwnContent(host)
  useContent(
    host,
    () => {
      const children = owner.children()
      const { values, text } = model().value
      return typeof children === 'function' ? children(values) : text
    },
    () => typeof owner.children() === 'function' || !ownContent(),
  )
  return { root }
}
