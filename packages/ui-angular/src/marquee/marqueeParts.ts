import {
  ApplicationRef,
  DestroyRef,
  Directive,
  ElementRef,
  InjectionToken,
  TemplateRef,
  ViewContainerRef,
  afterEveryRender,
  booleanAttribute,
  computed,
  effect,
  inject,
  numberAttribute,
  signal,
  untracked,
} from '@angular/core'
import type { EmbeddedViewRef, Provider, Signal, WritableSignal } from '@angular/core'
import { MARQUEE_CSS } from '@hamur/ui-core'
import { getMarqueeCopies, marqueePrimitive } from '@hamur/ui-dom/marquee'
import type { MarqueeApi, MarqueeView } from '@hamur/ui-dom/marquee'
import { useDisabledGuard } from '../internals/disabledGuard'
import { injectDirection } from '../internals/direction'
import { useInlineStyle } from '../internals/inlineStyle'
import { injectModel } from '../internals/instanceModel'
import { createRoot, injectRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import { injectSsrState, markAdded } from '../internals/ssr'
import { useTriggerText } from '../internals/triggerText'

interface Owner {
  [member: string]: any
}
const numberOr =
  (fallback: number) =>
  (value: unknown): number =>
    value === null || value === undefined || value === '' ? fallback : numberAttribute(value)

export const toOptionalBoolean = (value: unknown) =>
  value === undefined || value === null ? undefined : booleanAttribute(value)
export const toSpeed = numberOr(50)
export const toLoopCount = numberOr(Infinity)
export const toNativeButton = (value: unknown) =>
  value === undefined ? true : booleanAttribute(value)

/** What `[hamurMarqueeContentElement]` receives: the position of the Content, 0 for the original. */
export interface MarqueeContentProps {
  index: number
}

/** What `<ng-template hamurMarqueeContent let-props="props" let-index="index">` receives. */
export interface MarqueeContentContext {
  $implicit: MarqueeContentProps
  props: MarqueeContentProps
  index: number
}

interface Template {
  ref: TemplateRef<MarqueeContentContext>
  anchor: Node
}

/** What the Viewport shares with the Content template inside it. */
interface MarqueeViewportContext {
  readonly template: WritableSignal<Template | null>
}

const MARQUEE_VIEWPORT = new InjectionToken<MarqueeViewportContext>('BaseUiMarqueeViewport')

export const provideMarqueeViewport: Provider = {
  provide: MARQUEE_VIEWPORT,
  useFactory: (): MarqueeViewportContext => ({ template: signal<Template | null>(null) }),
}

const api = (root: Root) => () => instanceOf(root).api as unknown as MarqueeApi

/** A part outside a Root renders on an instance of its own, whose `outside` option shows no state and warns. */
function injectOutside(): PartHooks | undefined {
  if (inject(tokenOf(marqueePrimitive), { optional: true })) return undefined
  const root = createRoot(marqueePrimitive)
  root.options = signal({ outside: true }) as Signal<Record<string, unknown>>
  inject(DestroyRef).onDestroy(() => root.instance?.destroy())
  return { root, state: () => ({}) }
}

const LTR = { rtl: false }
const RTL = { rtl: true }

/** The keyframes in the document, the direction, and the motion's sync after every render once the Root is bound. */
export function injectMarqueeRoot(_owner: Owner): PartHooks {
  const root = injectRoot(marqueePrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const direction = injectDirection()
  useInlineStyle({ css: MARQUEE_CSS, element: host, beforeOnServer: true })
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
    options: () => ({ renderer: direction() === 'rtl' ? RTL : LTR }),
    bound() {
      ready = true
      api(root)().sync()
      return () => {
        ready = false
      }
    },
  }
}

interface Slot {
  start: Comment
  view: EmbeddedViewRef<MarqueeContentContext>
}

function createContext(index: number): MarqueeContentContext {
  const props = { index }
  return { $implicit: props, props, index }
}

function slotNodes(slot: Slot): Node[] {
  const roots = slot.view.rootNodes as Node[]
  const last = roots[roots.length - 1]
  const nodes: Node[] = [slot.start]
  if (!last || !slot.start.parentNode) {
    return [...nodes, ...roots]
  }
  for (let node = slot.start.nextSibling; node; node = node.nextSibling) {
    nodes.push(node)
    if (node === last) {
      return nodes
    }
  }
  return [...nodes, ...roots]
}

/**
 * The Viewport stamps the `<ng-template hamurMarqueeContent>` inside it once for the original and
 * once more per copy the snapshot asks for.
 */
export function injectMarqueeViewport(_owner: Owner): PartHooks {
  const outside = injectOutside()
  const root = outside?.root ?? injectRoot(marqueePrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const appRef = inject(ApplicationRef)
  const { template } = inject(MARQUEE_VIEWPORT)
  const copyCount = injectModel(root, (state, options) =>
    getMarqueeCopies(state as MarqueeView, options),
  )
  const copies = computed(() => copyCount().value)
  let slots: Slot[] = []
  let stamped: TemplateRef<MarqueeContentContext> | null = null
  let destroyed = false

  const destroySlot = (slot: Slot) => {
    const nodes = slotNodes(slot)
    slot.view.destroy()
    for (const node of nodes) {
      node.parentNode?.removeChild(node)
    }
  }
  const clear = () => {
    for (const slot of slots.splice(0)) destroySlot(slot)
  }
  const stamp = (next: Template | null, count: number) => {
    if (destroyed) return
    if (next?.ref !== stamped) {
      clear()
      stamped = next?.ref ?? null
    }
    if (!next) return
    for (const slot of slots.splice(count)) destroySlot(slot)
    const doc = host.ownerDocument
    const created: Slot[] = []
    while (slots.length < count) {
      const index = slots.length
      const previous = slots[index - 1]
      const before = previous
        ? (slotNodes(previous).at(-1)!.nextSibling ?? null)
        : next.anchor.parentNode === host
          ? next.anchor.nextSibling
          : null
      const view = next.ref.createEmbeddedView(createContext(index))
      appRef.attachView(view)
      const slot: Slot = { start: markAdded(doc.createComment('')), view }
      for (const node of [slot.start, ...(view.rootNodes as Node[])]) {
        host.insertBefore(markAdded(node), before)
      }
      slots.push(slot)
      created.push(slot)
    }
    for (const slot of created) {
      slot.view.detectChanges()
      for (const node of slotNodes(slot)) markAdded(node)
    }
  }

  effect(() => {
    const current = template()
    const count = current ? 1 + copies() : 0
    untracked(() => stamp(current, count))
  })
  inject(DestroyRef).onDestroy(() => {
    destroyed = true
    clear()
    slots = []
  })
  return { root, ...outside }
}

/**
 * The moving content: `<ng-template hamurMarqueeContent let-props="props">` inside the Viewport,
 * whose root element spreads `props` with `[hamurMarqueeContentElement]`. The Viewport stamps it
 * once for the original and once more per copy; the copies are hidden from assistive technology
 * and left out of the tab order.
 */
@Directive({ selector: 'ng-template[hamurMarqueeContent]' })
export class MarqueeContent {
  constructor() {
    const viewport = inject(MARQUEE_VIEWPORT, { optional: true })
    const ref = inject<TemplateRef<MarqueeContentContext>>(TemplateRef)
    const anchor = inject<ElementRef<Node>>(ElementRef).nativeElement
    if (viewport) {
      const template = { ref, anchor }
      viewport.template.set(template)
      inject(DestroyRef).onDestroy(() => {
        if (untracked(viewport.template) === template) {
          viewport.template.set(null)
        }
      })
      return
    }
    inject(ViewContainerRef).createEmbeddedView(ref, createContext(0))
  }

  static ngTemplateContextGuard(
    _directive: MarqueeContent,
    _context: unknown,
  ): _context is MarqueeContentContext {
    return true
  }
}

/** The Content's element in each stamp: its position is the part's `index`. */
export function injectMarqueeContentElement(owner: Owner): PartHooks {
  const outside = injectOutside()
  return {
    ...outside,
    props: () => ({ index: (owner.props() as MarqueeContentProps | null | undefined)?.index ?? 0 }),
  }
}

/** A part outside a Root renders on its own instance. */
export function injectMarqueePart(_owner: Owner): PartHooks {
  return injectOutside() ?? {}
}

/** A PlayControl with a name of its own, or text, is not given the generated one. */
export function injectMarqueePlayControl(owner: Owner): PartHooks {
  const outside = injectOutside()
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const text = useTriggerText(host)
  useDisabledGuard(
    host,
    () => Boolean(owner.state()?.disabled),
    () => true,
  )
  return {
    ...outside,
    props: (authored) => ({
      'aria-label': authored?.['aria-label'],
      'aria-labelledby': authored?.['aria-labelledby'],
      text: text(),
    }),
  }
}
