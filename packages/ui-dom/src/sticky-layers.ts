import { getComputedStyle, getParentNode, isElement } from '@floating-ui/utils/dom'
import {
  REASONS,
  STICKY_AVAILABLE_HEIGHT,
  STICKY_COVERED,
  STICKY_FOCUS_PADDING,
  STICKY_LAYER_ATTRIBUTE,
  STICKY_MAX_DEPTH,
  STICKY_OFFSET,
  STICKY_PADDING,
  STICKY_SCROLLER_ATTRIBUTE,
  getStickyCover,
  getStickyExtent,
  getStickyReservedInset,
  getStickyScrollPadding,
  getStickyTotal,
  isStickyInView,
  isStickyOverflowing,
  isStickyStuck,
} from '@hamur/ui-core'
import type { StickySide } from '@hamur/ui-core'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, contains } from '@hamur/ui-utils/shadowDom'
import { AnimationFrame } from '@hamur/ui-utils/useAnimationFrame'
import { isTypeableElement } from './popups/element'
import { isPageScroller, watchScroll } from './scroll-direction'

export interface StickyLayerInput {
  side: StickySide
  /** Whether it pushes the later layers and counts in the variables and the scroll padding. */
  stack: boolean
  /** `false` on any layer leaves the container's scroll padding to the app. */
  scrollPadding: boolean
  /** `false` for a layer that is not there yet: it counts nowhere, the scroll padding included. */
  covers: boolean
  /** The px of its cover out of view, `Infinity` for all: only the scroll padding counts them. */
  reduced: number
}

export type StickyLayerReason =
  | typeof REASONS.initial
  | typeof REASONS.scroll
  | typeof REASONS.windowResize
  | typeof REASONS.containerResize
  | typeof REASONS.none

export interface StickyLayerFacts {
  /** The px the earlier layers of its side cover, as `--sticky-offset`. */
  readonly offset: number
  /** The px of the scrollport the other layers leave, as `--sticky-available-height`. */
  readonly availableHeight: number
  /** Whether it is shifted from its place in the flow to hold its edge; never for `fixed`. */
  readonly stuck: boolean
  /** Whether it is taller than `availableHeight`. Turns off only once the container grew. */
  readonly overflowing: boolean
}

export type StickyLayerListener = (
  facts: StickyLayerFacts,
  change: { reason: StickyLayerReason; event: Event | undefined },
) => void

/** The px the layers of a scroll container cover now, and the px its scroll padding counts. */
export interface StickyOffsets {
  readonly top: number
  readonly bottom: number
  readonly paddingTop: number
  readonly paddingBottom: number
}

export interface StickyLayer {
  /** The nearest scroll container, or the document element for the page. */
  readonly scroller: HTMLElement
  /** `undefined` until the first measure, a microtask after it was added. */
  readonly facts: StickyLayerFacts | undefined
  update(input: Partial<StickyLayerInput>): void
  /** Measures again, now: for a change no resize or scroll tells of, such as a new class. */
  refresh(): void
  /** As `refresh`, in a microtask, once for every call before it. */
  refreshSoon(): void
  /** The scroll position where the layer meets its edge; `null` when it is not `position: sticky`. */
  getPinStart(): number | null
  dispose(): void
}

const SIDES = ['top', 'bottom'] as const
const NO_OFFSETS: StickyOffsets = { top: 0, bottom: 0, paddingTop: 0, paddingBottom: 0 }
const px = (value: number) => `${Math.round(value * 100) / 100}px`

const isScrollContainer = (element: Element) => {
  const { overflowX, overflowY } = getComputedStyle(element)
  return [overflowX, overflowY].some((each) => /auto|scroll|hidden|overlay/.test(each))
}

function findScroller(node: Node): HTMLElement {
  const doc = node.ownerDocument!
  const html = doc.documentElement
  let parent = getParentNode(node)
  // Any document element ends it: `getParentNode` gives one of a replaced document back as its own parent.
  while (isElement(parent) && parent.localName !== 'html') {
    // The body's overflow is the viewport's, unless the document element has its own.
    const isViewport = parent === doc.body && !isScrollContainer(html)
    if (!isViewport && isScrollContainer(parent)) return parent as HTMLElement
    parent = getParentNode(parent)
  }
  return html
}

export function findStickyScroller(element: Element): HTMLElement {
  return getComputedStyle(element).position === 'fixed'
    ? ownerDocument(element).documentElement
    : findScroller(element)
}

function getHosts(element: Element) {
  const nodes = [element]
  for (let root = element.getRootNode(); (root as ShadowRoot).host;) {
    const { host } = root as ShadowRoot
    nodes.unshift(host)
    root = host.getRootNode()
  }
  return nodes
}

function compareLayers(a: Element, b: Element) {
  const first = getHosts(a)
  const second = getHosts(b)
  let index = 0
  while (index < first.length - 1 && index < second.length - 1 && first[index] === second[index]) {
    index += 1
  }
  if (first[index] === second[index]) return first.length - second.length
  // eslint-disable-next-line no-bitwise
  return first[index].compareDocumentPosition(second[index]) & 4 ? -1 : 1
}

/** Where `inset` is going: the computed value of a running transition is still the old one. */
function readInset(element: Element, side: StickySide, style: CSSStyleDeclaration) {
  const running = element
    .getAnimations?.()
    .find((each) => (each as CSSTransition).transitionProperty === side)
  const frames = (running?.effect as KeyframeEffect | null | undefined)?.getKeyframes()
  const end = parseFloat(String(frames?.[frames.length - 1]?.[side]))
  return { inset: Number.isNaN(end) ? parseFloat(style[side]) : end, isMoving: !!running }
}

function getTranslation(element: Element, style: CSSStyleDeclaration, height: number) {
  let moved = 0
  if (style.transform && style.transform !== 'none') {
    const { DOMMatrixReadOnly: Matrix } = ownerWindow(element) as Window & typeof globalThis
    moved += Matrix ? new Matrix(style.transform).m42 : 0
  }
  const y = style.translate && style.translate !== 'none' ? style.translate.split(' ')[1] : ''
  if (y) moved += parseFloat(y) * (y.endsWith('%') ? height / 100 : 1) || 0
  return moved
}

/** The border box in layout px: a transform on the element or around it is not in it. */
function getLayoutHeight(element: HTMLElement, style = getComputedStyle(element)) {
  const { offsetHeight } = element
  if (!offsetHeight) return element.getBoundingClientRect().height
  let height = parseFloat(style.height)
  if (style.boxSizing !== 'border-box') {
    height += parseFloat(style.paddingTop) + parseFloat(style.paddingBottom)
    height += parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth)
  }
  // `offsetHeight` is rounded; the computed height has the fraction, but not for every `display`.
  return Math.abs(height - offsetHeight) <= 1 ? height : offsetHeight
}

/** What the transforms on and around `element` scale it by; `0` when nothing of it can be read. */
function getScale(element: HTMLElement) {
  if (isPageScroller(element)) return 1
  const height = getLayoutHeight(element)
  const drawn = element.getBoundingClientRect().height
  if (Math.abs(drawn - height) < 1) return 1
  const scale = drawn / height
  return scale < 0.01 ? 0 : scale
}

interface Entry {
  readonly element: HTMLElement
  readonly input: StickyLayerInput
  readonly listener: StickyLayerListener
  registry: Registry
  facts: StickyLayerFacts | undefined
  isTold: boolean
  stop: () => void
  position: string
  /** Whether a transition of its inset runs. */
  isMoving: boolean
  inset: number
  height: number
  /** The largest space it did not fit in, while `overflowing`. */
  tight: Space | undefined
  offset: number
  /** The extent with every earlier layer in view, for the scroll padding. */
  reserved: number
  full: { inset: number; offset: number } | undefined
  /** Its place in the flow, from its container's top. */
  flow: number
  shift: number
  start: number
  cover: number
  inView: boolean
}

interface Port {
  top: number
  height: number
  scrollTop: number
  scale: number
}

interface Space {
  height: number
  width: number
}

interface PaddingRecord {
  value: string
  priority: string
  written: string
}

const JUMP_ENDS = ['focusout', 'focusin', 'pointerdown', 'keydown'] as const

const registries = new WeakMap<Element, Registry>()

class Registry {
  readonly entries = new Set<Entry>()
  readonly watchers = new Set<(offsets: StickyOffsets) => void>()
  offsets = NO_OFFSETS
  private readonly isPage: boolean
  private readonly win: Window & typeof globalThis
  private readonly padding: Partial<Record<StickySide, PaddingRecord>> = {}
  private readonly variables = new Map<string, string>()
  private readonly resize = new AnimationFrame()
  private observer: ResizeObserver | undefined
  private observed = new Set<Element>()
  private isJumping = false
  private jumpStops: (() => void)[] = []
  private stops: (() => void)[] = []
  private depth = 0
  private queued = false
  private contentHeight = 0
  private scrollTop = 0
  /** Whether the container was scaled to nothing when it was measured. */
  private isFlat = false

  constructor(readonly scroller: HTMLElement) {
    this.isPage = isPageScroller(scroller)
    this.win = ownerWindow(scroller) as Window & typeof globalThis
  }

  add(entry: Entry) {
    if (this.entries.size === 0) this.connect()
    this.entries.add(entry)
    entry.registry = this
    const { element } = entry
    const refresh = (event: TransitionEvent) => {
      const moved = /^(top|bottom|inset)/.test(event.propertyName)
      if (event.target === element && moved) this.measure(REASONS.none, event)
    }
    const stops = [
      addEventListener(element, 'transitionend', refresh),
      addEventListener(element, 'focusin', () => this.enterFocus(entry)),
      addEventListener(element, 'focusout', (event) => {
        if (!contains(element, event.relatedTarget as Element | null)) this.dropFocus()
      }),
      // Before the browser scrolls to the element that gets the focus.
      addEventListener(element.getRootNode(), 'focusout', (event) => {
        const next = (event as FocusEvent).relatedTarget as Element | null
        // A move inside one shadow root is not seen on the window.
        this.endJump()
        if (contains(element, next)) this.takeFocus(entry)
      }),
    ]
    entry.stop = () => {
      for (const stop of stops) stop()
    }
    this.schedule()
  }

  remove(entry: Entry) {
    if (!this.entries.delete(entry)) return
    entry.stop()
    if (this.needsScript(entry)) this.dropFocus()
    entry.element.style.removeProperty(STICKY_OFFSET)
    entry.element.style.removeProperty(STICKY_AVAILABLE_HEIGHT)
    entry.element.removeAttribute(STICKY_LAYER_ATTRIBUTE)
    if (this.entries.size > 0) this.schedule()
    else this.disconnect()
  }

  release() {
    if (this.entries.size === 0 && this.watchers.size === 0) registries.delete(this.scroller)
  }

  schedule() {
    if (this.queued) return
    this.queued = true
    queueMicrotask(() => {
      if (this.queued) this.measure(REASONS.none)
    })
  }

  measure(reason: StickyLayerReason, event?: Event) {
    this.queued = false
    for (const entry of Array.from(this.entries)) {
      if (findStickyScroller(entry.element) !== this.scroller) move(entry)
    }
    if (this.entries.size === 0) return
    const entries = Array.from(this.entries)
    entries.sort((a, b) => compareLayers(a.element, b.element))
    this.observe(entries)
    const port = this.getPort()
    this.isFlat = getScale(this.scroller) === 0
    this.contentHeight = this.scroller.scrollHeight
    for (const side of SIDES) {
      const layers = entries.filter((entry) => entry.input.side === side)
      if (side === 'bottom') layers.reverse()
      layers.forEach((entry, index) => this.measureLayer(entry, layers.slice(0, index)))
    }
    for (const entry of entries) {
      const available = Math.max(
        0,
        port.height - this.getOthers(entry, 'top') - this.getOthers(entry, 'bottom'),
      )
      this.fit(entry, available)
      entry.element.style.setProperty(STICKY_AVAILABLE_HEIGHT, px(available))
      entry.facts = {
        offset: entry.offset,
        availableHeight: available,
        stuck: entry.facts?.stuck ?? false,
        overflowing: entry.tight !== undefined,
      }
    }
    this.measureFlow(entries, port)
    this.writePadding(entries)
    this.locate(entries, port, reason, event)
  }

  // Its own size says nothing while it overflows: CSS keyed on `data-overflowing` may have shrunk it.
  private fit(entry: Entry, height: number) {
    const width = this.isPage ? this.win.innerWidth : this.scroller.offsetWidth
    const { tight } = entry
    if (isStickyOverflowing(entry.height, height)) {
      entry.tight = {
        height: Math.max(height, tight?.height ?? 0),
        width: Math.max(width, tight?.width ?? 0),
      }
    } else if (tight && (isStickyOverflowing(height, tight.height) || width > tight.width)) {
      entry.tight = undefined
    }
  }

  getPinStart(entry: Entry) {
    if (this.queued) this.measure(REASONS.none)
    if (entry.position !== 'sticky' || !Number.isFinite(entry.inset)) return null
    const port = this.getPort()
    const { start, shift } = this.getPlace(entry, port)
    const flow = start - shift + port.scrollTop
    return entry.input.side === 'top'
      ? flow - entry.inset
      : flow + entry.height + entry.inset - port.height
  }

  private connect() {
    const { scroller, win } = this
    for (let node = scroller; !isPageScroller(node); node = findScroller(node)) this.depth += 1
    scroller.setAttribute(STICKY_SCROLLER_ATTRIBUTE, String(this.depth))
    this.scrollTop = scroller.scrollTop
    if (win.ResizeObserver) {
      this.observer = new win.ResizeObserver(this.measureNextFrame)
    }
    const children = new win.MutationObserver(this.measureNextFrame)
    children.observe(scroller, { childList: true })
    const unfold = (event: Event) => {
      if (this.isFlat) this.measure(REASONS.none, event)
    }
    this.stops = [
      watchScroll(scroller, (event) => {
        if (this.queued || this.isFlat || scroller.scrollHeight !== this.contentHeight) {
          this.measure(REASONS.scroll, event)
        } else {
          this.locate(Array.from(this.entries), this.getPort(), REASONS.scroll, event)
        }
      }),
      addEventListener(win, 'resize', (event) => this.measure(REASONS.windowResize, event)),
      addEventListener(win, 'click', this.startJump, true),
      addEventListener(win, 'transitionend', unfold),
      addEventListener(win, 'animationend', unfold),
      () => this.observer?.disconnect(),
      () => children.disconnect(),
      this.resize.cancel,
      this.endJump,
    ]
  }

  // In a frame: a resize the measure causes inside the observer's callback is a loop error.
  private measureNextFrame = () => this.resize.request(() => this.measure(REASONS.containerResize))

  private observe(entries: Entry[]) {
    const { observer, observed, scroller } = this
    if (!observer) return
    const next = new Set<Element>([scroller, ...Array.from(scroller.children)])
    for (const { element } of entries) next.add(element).add(this.getContainer(element))
    for (const element of observed) if (!next.has(element)) observer.unobserve(element)
    for (const element of next) if (!observed.has(element)) observer.observe(element)
    this.observed = next
  }

  // A click may jump to a target, which needs the padding; the next input or focus drops it again.
  private startJump = () => {
    const { scroller, win } = this
    const isHeld = getComputedStyle(scroller).getPropertyValue(STICKY_FOCUS_PADDING).trim() !== ''
    if (this.isJumping || !isHeld || isTypeableElement(activeElement(ownerDocument(scroller)))) {
      return
    }
    this.isJumping = true
    this.dropFocus()
    scroller.setAttribute(STICKY_SCROLLER_ATTRIBUTE, '')
    this.jumpStops = JUMP_ENDS.map((type) => addEventListener(win, type, this.endJump, true))
  }

  private endJump = () => {
    if (!this.isJumping) return
    this.isJumping = false
    for (const stop of this.jumpStops.splice(0)) stop()
    this.scroller.setAttribute(STICKY_SCROLLER_ATTRIBUTE, String(this.depth))
    const focused = activeElement(ownerDocument(this.scroller))
    for (const entry of this.entries) if (contains(entry.element, focused)) this.takeFocus(entry)
  }

  private disconnect() {
    for (const stop of this.stops.splice(0)) stop()
    this.observer = undefined
    this.observed = new Set()
    this.queued = false
    this.depth = 0
    for (const side of SIDES) this.restorePadding(side)
    for (const name of this.variables.keys()) this.scroller.style.removeProperty(name)
    this.variables.clear()
    this.scroller.removeAttribute(STICKY_SCROLLER_ATTRIBUTE)
    this.publish(NO_OFFSETS)
    this.release()
  }

  private getPort(): Port {
    const { scroller, isPage } = this
    const scale = getScale(scroller) || 1
    return {
      scale,
      top: isPage ? 0 : rectTop(scroller) + scroller.clientTop * scale,
      height: scroller.clientHeight,
      scrollTop: (isPage && scroller.ownerDocument.scrollingElement
        ? scroller.ownerDocument.scrollingElement
        : scroller
      ).scrollTop,
    }
  }

  // Past `display: contents`: such a wrapper has no position.
  private getContainer(element: Element): HTMLElement {
    let parent = getParentNode(element)
    while (isElement(parent) && parent !== this.scroller && parent.localName !== 'html') {
      if (getComputedStyle(parent).display !== 'contents') return parent as HTMLElement
      parent = getParentNode(parent)
    }
    return this.scroller
  }

  private measureLayer(entry: Entry, earlier: Entry[]) {
    const { element, input } = entry
    const { side } = input
    const pushing = earlier.filter((each) => each.input.stack && each.input.covers)
    const reservedOffset = getStickyTotal(pushing.map((each) => each.reserved))
    entry.offset = getStickyTotal(
      pushing.map((each) => Math.max(0, getStickyExtent(each) - each.input.reduced)),
    )
    element.style.setProperty(STICKY_OFFSET, px(entry.offset))
    const style = getComputedStyle(element)
    entry.position = style.position
    entry.height = getLayoutHeight(element, style)
    const read = readInset(element, side, style)
    let { inset } = read
    entry.isMoving = read.isMoving && entry.position === 'sticky'
    // A container's own padding holds a sticky box off its edge.
    if (entry.position === 'sticky' && !this.isPage) {
      const { paddingTop, paddingBottom } = getComputedStyle(this.scroller)
      inset += parseFloat(side === 'top' ? paddingTop : paddingBottom) || 0
    }
    const isPinned = entry.position === 'sticky' || entry.position === 'fixed'
    entry.inset = isPinned && !Number.isNaN(inset) ? inset : -Infinity
    if (entry.offset === reservedOffset) entry.full = { inset: entry.inset, offset: entry.offset }
    entry.reserved = getStickyExtent({
      height: entry.height,
      inset: getStickyReservedInset({ ...entry, reserved: reservedOffset }),
    })
  }

  private getOthers(entry: Entry, side: StickySide) {
    return getStickyTotal(
      Array.from(this.entries, (each) =>
        each !== entry && each.input.side === side && each.input.stack && each.input.covers
          ? getStickyExtent(each) - each.input.reduced
          : 0,
      ),
    )
  }

  // `position: relative` for one reading, put back before a paint.
  private measureFlow(entries: Entry[], port: Port) {
    for (const entry of entries) {
      if (entry.position === 'sticky') {
        const { style } = entry.element
        // Setting `top` would cancel its transition: what it moves the box by is subtracted instead.
        const { isMoving } = entry
        const names = isMoving ? ['position'] : ['position', 'top', 'bottom']
        const saved = names.map(
          (name) => [name, style.getPropertyValue(name), style.getPropertyPriority(name)] as const,
        )
        style.setProperty('position', 'relative', 'important')
        if (!isMoving) {
          style.setProperty('top', 'auto', 'important')
          style.setProperty('bottom', 'auto', 'important')
        }
        const { top, bottom } = getComputedStyle(entry.element)
        const moved = isMoving ? parseFloat(top) || -parseFloat(bottom) || 0 : 0
        entry.flow = 0
        entry.flow = this.getPlace(entry, port).shift - moved
        for (const [name, value, priority] of saved) {
          if (value) style.setProperty(name, value, priority)
          else style.removeProperty(name)
        }
      }
    }
  }

  private getPlace(entry: Entry, port: Port) {
    const { element } = entry
    const container = this.getContainer(element)
    const scale = container === this.scroller ? port.scale : getScale(container) || 1
    const translation = getTranslation(element, getComputedStyle(element), entry.height)
    const top = rectTop(element) - translation * scale
    const scrolled = container === this.scroller && !this.isPage ? port.scrollTop : 0
    return {
      start: (top - port.top) / port.scale,
      shift: (top - rectTop(container)) / scale + scrolled - entry.flow,
    }
  }

  private locate(entries: Entry[], port: Port, reason: StickyLayerReason, event?: Event) {
    this.scrollTop = port.scrollTop
    for (const entry of entries) {
      const { side, stack, covers, reduced } = entry.input
      const { start, shift } = this.getPlace(entry, port)
      entry.shift = shift
      entry.start = side === 'top' ? start : port.height - start - entry.height
      const isCovering = stack && covers && Number.isFinite(entry.inset)
      // The viewport a fixed box is laid out in can be taller than the scrollport is now.
      const from = entry.position === 'fixed' ? entry.inset : entry.start
      entry.cover = isCovering ? getStickyCover({ ...entry, start: from, reduced }) : 0
    }
    const covered = (side: StickySide, except?: Entry) =>
      getStickyTotal(
        entries.map((each) => (each !== except && each.input.side === side ? each.cover : 0)),
      )
    const focused = activeElement(ownerDocument(this.scroller))
    for (const entry of entries) {
      const { side } = entry.input
      const isInView =
        entry.position === 'fixed' ||
        (Number.isFinite(entry.inset) &&
          isStickyInView({
            ...entry,
            viewport: port.height,
            before: covered(side, entry),
            after: covered(side === 'top' ? 'bottom' : 'top', entry),
          }))
      entry.inView = isInView
      if (isInView) entry.element.setAttribute(STICKY_LAYER_ATTRIBUTE, String(this.depth))
      else entry.element.removeAttribute(STICKY_LAYER_ATTRIBUTE)
      if (contains(entry.element, focused)) this.takeFocus(entry)
    }
    const padding = (side: StickySide) => getReservedTotal(entries, side)
    this.publish({
      top: covered('top'),
      bottom: covered('bottom'),
      paddingTop: padding('top'),
      paddingBottom: padding('bottom'),
    })
    for (const entry of entries) {
      const change = { reason: entry.isTold ? reason : REASONS.initial, event }
      const stuck = entry.position === 'sticky' && isStickyStuck(entry.input.side, entry.shift)
      entry.facts = { ...entry.facts!, stuck }
      entry.isTold = true
      entry.listener(entry.facts, change)
    }
  }

  private publish(offsets: StickyOffsets) {
    const before = this.offsets
    this.offsets = offsets
    if (this.entries.size > 0) {
      this.write(STICKY_COVERED.top, px(offsets.top))
      this.write(STICKY_COVERED.bottom, px(offsets.bottom))
      this.write(STICKY_PADDING.top, px(offsets.paddingTop))
      this.write(STICKY_PADDING.bottom, px(offsets.paddingBottom))
    }
    const keys = Object.keys(offsets) as (keyof StickyOffsets)[]
    if (keys.every((key) => px(offsets[key]) === px(before[key]))) return
    for (const watcher of Array.from(this.watchers)) watcher(offsets)
  }

  private write(name: string, value: string) {
    if (this.variables.get(name) === value) return
    this.variables.set(name, value)
    this.scroller.style.setProperty(name, value)
  }

  private writePadding(entries: Entry[]) {
    const isOurs = entries.every((entry) => entry.input.scrollPadding)
    const { style } = this.scroller
    for (const side of SIDES) {
      const name = `scroll-padding-${side}` as const
      this.restorePadding(side)
      const total = getReservedTotal(entries, side)
      if (isOurs && total > 0) {
        const value = style.getPropertyValue(name)
        const priority = style.getPropertyPriority(name)
        const author = getComputedStyle(this.scroller).getPropertyValue(name)
        style.setProperty(
          name,
          getStickyScrollPadding(author, Math.round(total * 100) / 100),
          priority,
        )
        this.padding[side] = { value, priority, written: style.getPropertyValue(name) }
      }
    }
  }

  private restorePadding(side: StickySide) {
    const record = this.padding[side]
    if (!record) return
    this.padding[side] = undefined
    const { style } = this.scroller
    const name = `scroll-padding-${side}`
    if (style.getPropertyValue(name) !== record.written) return
    if (record.value) style.setProperty(name, record.value, record.priority)
    else style.removeProperty(name)
  }

  // `STICKY_CSS` does not see a layer in another tree, or one too deep.
  private needsScript(entry: Entry) {
    return (
      this.depth > STICKY_MAX_DEPTH || entry.element.getRootNode() !== this.scroller.getRootNode()
    )
  }

  private takeFocus(entry: Entry) {
    if (this.isJumping || !this.needsScript(entry) || !(this.padding.top || this.padding.bottom))
      return
    if (entry.inView) this.scroller.style.setProperty(STICKY_FOCUS_PADDING, '0px')
    else this.dropFocus()
  }

  // With nothing focused before, `focusin` is the first to tell and Chromium has scrolled: undone.
  private enterFocus(entry: Entry) {
    const { scroller } = this
    const isKnown = scroller.style.getPropertyValue(STICKY_FOCUS_PADDING) !== ''
    this.takeFocus(entry)
    if (isKnown || scroller.style.getPropertyValue(STICKY_FOCUS_PADDING) === '') return
    const { scrollTop } = this.getPort()
    // A smooth scroll has not moved yet: going where the container is ends it.
    const isSmooth = getComputedStyle(scroller).scrollBehavior === 'smooth'
    if (isSmooth || scrollTop !== this.scrollTop) {
      scroller.scrollTo({ top: isSmooth ? scrollTop : this.scrollTop, behavior: 'instant' })
    }
  }

  private dropFocus() {
    this.scroller.style.removeProperty(STICKY_FOCUS_PADDING)
  }
}

const rectTop = (element: Element) => element.getBoundingClientRect().top

const getReservedTotal = (entries: Entry[], side: StickySide) =>
  getStickyTotal(
    entries.map((entry) =>
      entry.input.side === side && entry.input.stack && entry.input.covers ? entry.reserved : 0,
    ),
  )

function registryOf(scroller: HTMLElement) {
  let registry = registries.get(scroller)
  if (!registry) registries.set(scroller, (registry = new Registry(scroller)))
  return registry
}

function move(entry: Entry) {
  entry.registry.remove(entry)
  registryOf(findStickyScroller(entry.element)).add(entry)
}

/** Pins nothing: the element's own CSS does. The container's marks need `STICKY_CSS` in the page. */
export function addStickyLayer(
  element: HTMLElement,
  input: Partial<StickyLayerInput> & Pick<StickyLayerInput, 'side'>,
  listener: StickyLayerListener = () => {},
): StickyLayer {
  const registry = registryOf(findStickyScroller(element))
  const entry: Entry = {
    element,
    input: { stack: true, scrollPadding: true, covers: true, reduced: 0, ...input },
    listener,
    registry,
    facts: undefined,
    isTold: false,
    stop: () => {},
    position: '',
    isMoving: false,
    inset: -Infinity,
    height: 0,
    tight: undefined,
    offset: 0,
    reserved: 0,
    full: undefined,
    flow: 0,
    shift: 0,
    start: 0,
    cover: 0,
    inView: false,
  }
  registry.add(entry)
  return {
    get scroller() {
      return entry.registry.scroller
    },
    get facts() {
      return entry.facts
    },
    update(next) {
      const keys = Object.keys(next) as (keyof StickyLayerInput)[]
      if (keys.every((key) => next[key] === entry.input[key])) return
      if (next.side && next.side !== entry.input.side) entry.full = undefined
      Object.assign(entry.input, next)
      entry.registry.schedule()
    },
    refresh: () => entry.registry.measure(REASONS.none),
    refreshSoon: () => entry.registry.schedule(),
    getPinStart: () => entry.registry.getPinStart(entry),
    dispose: () => entry.registry.remove(entry),
  }
}

/** What the layers of `scroller` cover: the document element for the page. */
export function getStickyOffsets(scroller: Element): StickyOffsets {
  return registries.get(scroller)?.offsets ?? NO_OFFSETS
}

/** Also told of layers added later; returns the stop. */
export function watchStickyOffsets(
  scroller: HTMLElement,
  fn: (offsets: StickyOffsets) => void,
): () => void {
  const registry = registryOf(scroller)
  const watcher = (offsets: StickyOffsets) => fn(offsets)
  registry.watchers.add(watcher)
  return () => {
    registry.watchers.delete(watcher)
    registry.release()
  }
}
