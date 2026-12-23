import {
  ApplicationRef,
  Component,
  DestroyRef,
  ElementRef,
  EnvironmentInjector,
  Injector,
  TemplateRef,
  ViewContainerRef,
  createComponent,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core'
import type { ComponentRef, EmbeddedViewRef, Signal, WritableSignal } from '@angular/core'
import type { VirtualizerRange, VirtualizerScrollToIndexOptions } from '@hamur/ui-core'
import { getVirtualizerHeaderProps } from '@hamur/ui-dom'
import type {
  VirtualizerItemChannel,
  VirtualizerRenderSnapshot,
  VirtualizerRow,
  VirtualizerSection,
} from '@hamur/ui-dom'
import {
  getVirtualizerPartLayout,
  getVirtualizerPartLayoutStyles,
  getVirtualizerPartView,
  virtualizerPrimitive,
} from '@hamur/ui-dom/virtualizer'
import type { VirtualizerApi, VirtualizerOptions, VirtualizerView } from '@hamur/ui-dom/virtualizer'
import { bindPart } from '@hamur/ui-dom/primitive/index'
import type { Unbind } from '@hamur/ui-dom/primitive/index'
import { writeAttributes } from '@hamur/ui-dom/primitive/attributes'
import { injectDirection } from '../internals/direction'
import { createBaseUiId } from '../internals/ids'
import { injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import { injectSsrState, markAdded } from '../internals/ssr'
import type { SsrState } from '../internals/ssr'
import { VIRTUALIZER_HOST, VIRTUALIZER_ITEM } from '../internals/virtualizerHost'
import type {
  VirtualizerActions,
  VirtualizerGroup,
  VirtualizerGroupHeaderContext,
  VirtualizerItemContext,
} from './types'

type Props = Record<string, unknown>

interface Owner {
  [member: string]: any
}
const numberOr = (fallback: number) => (value: unknown) =>
  value == null || value === '' ? fallback : Number(value)
export const toEndReachedThreshold = numberOr(0)
export const toStartReachedThreshold = numberOr(0)
export const toInitialItemCount = numberOr(15)

const apiOf = (root: Root) => instanceOf(root).api as unknown as VirtualizerApi

/** The methods of the Virtualizer the app calls: the controller's actions. */
export abstract class VirtualizerActionsBase implements VirtualizerActions {
  private readonly ɵroot = injectRoot(virtualizerPrimitive)

  private get actions() {
    return apiOf(this.ɵroot).controller.actions
  }

  /** Scrolls the item at `index` into view, mounted or not. */
  scrollToIndex(index: number, options?: VirtualizerScrollToIndexOptions) {
    this.actions.scrollToIndex(index, options)
  }

  /** The offset and size of the item at `index`, measured or estimated; `null` out of range. */
  getItemMetrics(index: number) {
    return this.actions.getItemMetrics(index)
  }

  /** The index of the item at an offset from the start of the list; `null` when empty. */
  getIndexAtOffset(offset: number) {
    return this.actions.getIndexAtOffset(offset)
  }

  /** Drops the measured sizes and measures the rendered rows again, keeping the first visible row. */
  remeasure() {
    this.actions.remeasure()
  }

  /** The scroll offset and the measured size of each key, for `initialSnapshot`. */
  getSnapshot() {
    return this.actions.getSnapshot()
  }
}

/** The template a `hamurVirtualizerItem` or `hamurVirtualizerGroupHeader` hands the Virtualizer. */
export const createTemplateSignal = <T>() => signal<TemplateRef<T> | null>(null)

/** The view container at a template's own anchor: its views are placed before that comment, which hydration claims. */
const templateContainers = new WeakMap<TemplateRef<any>, ViewContainerRef>()

export function registerTemplateContainer(template: TemplateRef<any>, container: ViewContainerRef) {
  templateContainers.set(template, container)
}

export function unregisterTemplateContainer(template: TemplateRef<any>) {
  templateContainers.delete(template)
}

interface TemplateSlot<Context> {
  /** The comment that marks where the slot's nodes start, when they are placed by hand (a table's rows, a header). */
  start: Comment | null
  view: EmbeddedViewRef<Context>
  template: TemplateRef<Context>
}

interface ItemSlot extends TemplateSlot<VirtualizerItemContext> {
  channel: WritableSignal<VirtualizerItemChannel>
}

/** Where the hydrating client takes the element the server rendered for a part, instead of creating one. */
interface Adoption {
  ssr: SsrState
  parent: Node | null
  /** Whether the element is a child of the Root's host or of an element a part rendered: its restore is its own. */
  top: boolean
}

/** An element of the primitive's: its attributes are the slot's, and it is bound to it in the browser. */
class PartElement {
  readonly element: HTMLElement
  private readonly written = new Map<string, string>()
  private unbind: Unbind | undefined

  constructor(
    private readonly root: Root,
    private readonly slot: string,
    tag: string,
    doc: Document,
    adoption?: Adoption,
  ) {
    const taken = adoption?.ssr.adopt<HTMLElement>(
      adoption.parent,
      tag,
      (element) => element.getAttribute('data-slot')?.endsWith(`-${slot}`) ?? false,
    )
    this.element = taken ?? doc.createElement(tag)
    if (!adoption || adoption.top) markAdded(this.element)
  }

  write(props: Props) {
    const handle = instanceOf(this.root).part(this.slot as never, props)
    writeAttributes(this.element, handle.evaluate(props).attrs, this.written)
  }

  /** Binds once the element is in place: a slot with a `bind` (a measured row) is bound to it. */
  bind(props: Props) {
    if (this.root.server) return
    if (this.unbind) this.unbind.update(props)
    else {
      this.unbind = bindPart(instanceOf(this.root), this.slot, this.element, props, {
        presence: false,
      })
    }
  }

  dispose() {
    this.unbind?.()
    this.unbind = undefined
    this.element.remove()
  }
}

/** The view container of a row's element: the row's templates are views of it, which hydration claims. */
@Component({ selector: 'hamur-virtualizer-slots', template: '<ng-template #slots />' })
class VirtualizerSlots {
  readonly container = viewChild.required('slots', { read: ViewContainerRef })
}

interface RowEntry {
  part: PartElement
  slots: ItemSlot[]
  /** The row's element as a component with a view container; none in a table, which has no row element. */
  slotsHost: ComponentRef<VirtualizerSlots> | null
}

interface SectionEntry {
  part: PartElement
  header: TemplateSlot<VirtualizerGroupHeaderContext> | null
}

function slotNodes(slot: TemplateSlot<unknown>): Node[] {
  const roots = slot.view.rootNodes as Node[]
  const start = slot.start
  if (!start) return roots
  const last = roots[roots.length - 1]
  if (!last || !start.parentNode) return [start, ...roots]
  const nodes: Node[] = [start]
  let node = start.nextSibling
  while (node) {
    nodes.push(node)
    if (node === last) return nodes
    node = node.nextSibling
  }
  return [start, ...roots]
}

function arrange(parent: Node, nodes: readonly Node[]) {
  let previous: Node | null = null
  for (const node of nodes) {
    const expected: Node | null = previous ? previous.nextSibling : parent.firstChild
    if (node !== expected) parent.insertBefore(node, expected)
    previous = node
  }
}

function sameHeaderContext(a: VirtualizerGroupHeaderContext, b: VirtualizerGroupHeaderContext) {
  return (
    a.$implicit === b.$implicit &&
    a.groupIndex === b.groupIndex &&
    a.props.id === b.props.id &&
    a.props.hidden === b.props.hidden &&
    a.props.ref === b.props.ref
  )
}

/**
 * Draws the controller's rows into the Root: the spacer and the window that place them, a wrapper
 * per row and per group (parts of the primitive), the app's templates inside them, the trailing
 * content, and the table layout's padding bodies.
 */
class VirtualizerRenderer {
  private readonly host: HTMLElement
  private readonly doc: Document
  private readonly appRef = inject(ApplicationRef)
  private readonly injector = inject(Injector)
  private readonly environment = inject(EnvironmentInjector)
  private readonly ssr = injectSsrState()
  private readonly groupId = createBaseUiId()
  private rows = new Map<string, RowEntry>()
  private sections = new Map<string, SectionEntry>()
  private spacer: PartElement | null = null
  private windowPart: PartElement | null = null
  private trailingPart: PartElement | null = null
  private trailingSlot: TemplateSlot<unknown> | null = null
  private padding: { before: PartElement; after: PartElement; bodies: HTMLElement[] } | null = null
  private rendering = false
  private renderAgain = false
  private mounted = false
  private syncScheduled = false
  private destroyed = false

  constructor(
    private readonly root: Root,
    private readonly owner: Owner,
  ) {
    this.host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
    this.doc = this.host.ownerDocument
  }

  destroy() {
    this.destroyed = true
    for (const entry of this.rows.values()) this.destroyRow(entry)
    this.rows.clear()
    for (const section of this.sections.values()) this.destroySection(section)
    this.sections.clear()
    this.destroyTrailing()
    this.spacer?.dispose()
    this.windowPart?.dispose()
    this.spacer = this.windowPart = null
    this.removePadding()
  }

  /**
   * Draws a new render snapshot as soon as the controller publishes it, as the first one it makes
   * at mount, and until the returned undo.
   */
  mount(controller: VirtualizerApi['controller']) {
    this.mounted = true
    const stop = controller.subscribe(() => this.render())
    this.render()
    return () => {
      this.mounted = false
      stop()
    }
  }

  render() {
    if (this.destroyed) return
    if (this.rendering) {
      this.renderAgain = true
      return
    }
    this.rendering = true
    try {
      do {
        this.renderAgain = false
        this.renderOnce()
      } while (this.renderAgain)
    } finally {
      this.rendering = false
    }
    this.scheduleSync()
  }

  /** The controller reads the params once a render is done (`afterRender()`). */
  private scheduleSync() {
    if (this.syncScheduled || !this.mounted) return
    this.syncScheduled = true
    queueMicrotask(() => {
      this.syncScheduled = false
      if (this.mounted && !this.destroyed) apiOf(this.root).afterRender()
    })
  }

  private renderOnce() {
    const { root, owner, doc } = this
    const instance = instanceOf(root)
    const options = instance.options as VirtualizerOptions
    const state = instance.state as VirtualizerView
    const { controller, snapshot, collection, groups } = getVirtualizerPartView(state, options)
    const table = getVirtualizerPartLayout(options) === 'table'
    const itemTemplate = untracked(owner.itemTemplate) as TemplateRef<VirtualizerItemContext> | null
    const pending: Array<EmbeddedViewRef<unknown>> = []
    const binds: Array<() => void> = []
    const usedRows = new Set<string>()
    const usedSections = new Set<string>()
    const content: Node[] = []
    const { host } = this
    const styles = table ? null : getVirtualizerPartLayoutStyles(state, options)
    const layered = Boolean(styles?.spacer && styles.window)
    if (layered) {
      this.spacer ??= new PartElement(root, 'spacer', 'div', doc, this.adoption(host, true))
      this.windowPart ??= new PartElement(root, 'window', 'div', doc, this.adoption(host, true))
    }
    const rowsIn = layered ? this.windowPart!.element : host

    const renderRow = (row: VirtualizerRow, within: Node = rowsIn): Node[] => {
      if (!itemTemplate || row.items.some((index) => index >= collection.length)) return []
      usedRows.add(row.key)
      let entry = this.rows.get(row.key)
      if (!entry) {
        entry = {
          part: new PartElement(
            root,
            'row',
            'div',
            doc,
            table ? undefined : this.adoption(within, within === host),
          ),
          slots: [],
          slotsHost: null,
        }
        this.rows.set(row.key, entry)
      }
      if (table && entry.slotsHost) {
        this.destroyRowSlots(entry)
      } else if (!table && !entry.slotsHost) {
        for (const slot of entry.slots.splice(0)) this.destroySlot(slot)
        entry.slotsHost = this.createSlotsHost(entry.part.element)
      }
      const slots = row.items.map((index, position) =>
        this.ensureItemSlot(
          entry!,
          itemTemplate,
          collection,
          controller,
          position,
          index,
          row,
          pending,
        ),
      )
      for (const slot of entry.slots.splice(slots.length)) this.destroySlot(slot)
      if (table) return slots.flatMap(slotNodes)
      const props = { key: row.key, row, measured: snapshot.enabled }
      entry.part.write(props)
      binds.push(() => entry!.part.bind(props))
      return [entry.part.element]
    }

    for (const section of snapshot.sections) {
      if (section.group === -1 || !groups) {
        content.push(...section.rows.flatMap((row) => renderRow(row)))
        continue
      }
      content.push(
        this.renderSection(
          section,
          groups,
          snapshot,
          controller,
          renderRow,
          usedSections,
          pending,
          binds,
        ),
      )
    }

    const trailing = untracked(owner.trailing) as TemplateRef<unknown> | null | undefined
    if (trailing && snapshot.showTrailing) {
      if (this.trailingSlot && this.trailingSlot.template !== trailing) this.destroyTrailing()
      if (!this.trailingSlot) {
        this.trailingSlot = this.createSlot(trailing, {}, null)
        pending.push(this.trailingSlot.view)
      }
      if (table) {
        content.push(...slotNodes(this.trailingSlot))
        this.disposeTrailingPart()
      } else {
        const part = (this.trailingPart ??= new PartElement(root, 'trailing', 'div', doc))
        const props = { measured: snapshot.enabled }
        part.write(props)
        arrange(part.element, slotNodes(this.trailingSlot))
        binds.push(() => part.bind(props))
        content.push(part.element)
      }
    } else {
      this.destroyTrailing()
    }

    for (const [key, entry] of this.rows) {
      if (!usedRows.has(key)) {
        this.destroyRow(entry)
        this.rows.delete(key)
      }
    }
    for (const [key, section] of this.sections) {
      if (!usedSections.has(key)) {
        this.destroySection(section)
        this.sections.delete(key)
      }
    }

    if (table) {
      this.removeLayers()
      const anchor = itemTemplate
        ? templateContainers.get(itemTemplate)?.element.nativeElement
        : null
      this.appendOwn(host, content, anchor?.parentNode === host ? anchor : null)
      this.renderPadding(snapshot)
    } else {
      this.removePadding()
      if (layered) {
        const layers = this.spacer!
        const windowPart = this.windowPart!
        layers.write({})
        windowPart.write({})
        arrange(windowPart.element, content)
        this.appendOwn(host, [layers.element, windowPart.element])
      } else {
        this.removeLayers()
        this.appendOwn(host, content)
      }
    }

    for (const bind of binds) bind()
    for (const view of pending) {
      if (!view.destroyed) view.detectChanges()
    }
  }

  /** Puts `nodes` in order at the end of `host`, or before `end` (the comment a view container of the host is anchored at). */
  private appendOwn(host: HTMLElement, nodes: Node[], end: Node | null = null) {
    const own = new Set(nodes)
    let first: Node | null = end
    for (
      let node = end ? end.previousSibling : host.lastChild;
      node && own.has(node);
      node = node.previousSibling
    ) {
      first = node
    }
    let previous: Node | null = null
    for (const node of nodes) {
      const expected: Node | null = previous ? previous.nextSibling : first
      if (node !== expected) host.insertBefore(node, expected)
      previous = node
    }
  }

  private renderSection(
    section: VirtualizerSection,
    groups: readonly unknown[],
    snapshot: VirtualizerRenderSnapshot,
    controller: VirtualizerApi['controller'],
    renderRow: (row: VirtualizerRow, within: Node) => Node[],
    usedSections: Set<string>,
    pending: Array<EmbeddedViewRef<unknown>>,
    binds: (() => void)[],
  ): Node {
    usedSections.add(section.key)
    let entry = this.sections.get(section.key)
    if (!entry) {
      entry = { part: new PartElement(this.root, 'group', 'div', this.doc), header: null }
      this.sections.set(section.key, entry)
    }
    const headerId = `${this.groupId}-group-${section.group}`
    const template = untracked(
      this.owner.headerTemplate,
    ) as TemplateRef<VirtualizerGroupHeaderContext> | null
    const children: Node[] = []
    if (template) {
      const context: VirtualizerGroupHeaderContext = {
        $implicit: groups[section.group] as VirtualizerGroup,
        groupIndex: section.group,
        props: getVirtualizerHeaderProps({
          id: headerId,
          hidden: section.header === 'hidden',
          ref:
            snapshot.enabled && section.header === 'shown' && section.headerKey
              ? controller.measureRef(section.headerKey)
              : undefined,
        }),
      }
      if (entry.header && entry.header.template !== template) {
        this.destroySlot(entry.header)
        entry.header = null
      }
      if (!entry.header) {
        entry.header = this.createSlot(template, context, null)
        pending.push(entry.header.view)
      } else if (!sameHeaderContext(entry.header.view.context, context)) {
        Object.assign(entry.header.view.context, context)
        pending.push(entry.header.view)
      }
      children.push(...slotNodes(entry.header))
    } else if (entry.header) {
      this.destroySlot(entry.header)
      entry.header = null
    }
    children.push(...section.rows.flatMap((row) => renderRow(row, entry.part.element)))
    const props = { key: section.key, labelledBy: template ? headerId : undefined }
    entry.part.write(props)
    const { part } = entry
    binds.push(() => part.bind(props))
    arrange(entry.part.element, children)
    return entry.part.element
  }

  private ensureItemSlot(
    entry: RowEntry,
    template: TemplateRef<VirtualizerItemContext>,
    collection: readonly unknown[],
    controller: VirtualizerApi['controller'],
    position: number,
    index: number,
    row: VirtualizerRow,
    pending: Array<EmbeddedViewRef<unknown>>,
  ): ItemSlot {
    const channel = controller.getItemChannel(index, row.retained)
    const item = collection[index]
    let slot = entry.slots[position]
    if (slot && slot.template !== template) {
      this.destroySlot(slot)
      slot = undefined as unknown as ItemSlot
    }
    if (!slot) {
      const itemChannel = signal(channel)
      const context = { $implicit: item, index, props: channel.props }
      const tableContainer = entry.slotsHost ? undefined : templateContainers.get(template)
      const created = entry.slotsHost
        ? this.createHostedSlot<VirtualizerItemContext>(
            entry.slotsHost.instance.container(),
            position,
            template,
            context,
            itemChannel.asReadonly(),
          )
        : tableContainer
          ? this.createHostedSlot<VirtualizerItemContext>(
              tableContainer,
              undefined,
              template,
              context,
              itemChannel.asReadonly(),
            )
          : this.createSlot<VirtualizerItemContext>(template, context, itemChannel.asReadonly())
      slot = { ...created, channel: itemChannel }
      entry.slots[position] = slot
      pending.push(slot.view)
      return slot
    }
    const context = slot.view.context
    if (context.$implicit !== item || context.index !== index || context.props !== channel.props) {
      context.$implicit = item
      context.index = index
      context.props = channel.props
      pending.push(slot.view)
    }
    slot.channel.set(channel)
    return slot
  }

  private createSlot<Context>(
    template: TemplateRef<Context>,
    context: Context,
    channel: Signal<VirtualizerItemChannel> | null,
  ): TemplateSlot<Context> {
    const injector = Injector.create({
      providers: [{ provide: VIRTUALIZER_ITEM, useValue: channel }],
    })
    const view = template.createEmbeddedView(context, injector)
    this.appRef.attachView(view)
    for (const node of view.rootNodes as Node[]) markAdded(node)
    return { start: markAdded(this.doc.createComment('')), view, template }
  }

  /** A view of the row's own container, which the hydrating client takes from the server's. */
  private createHostedSlot<Context>(
    container: ViewContainerRef,
    index: number | undefined,
    template: TemplateRef<Context>,
    context: Context,
    channel: Signal<VirtualizerItemChannel>,
  ): TemplateSlot<Context> {
    const injector = Injector.create({
      providers: [{ provide: VIRTUALIZER_ITEM, useValue: channel }],
    })
    const view = container.createEmbeddedView(template, context, { index, injector })
    return { start: null, view, template }
  }

  private adoption(parent: Node | null, top: boolean): Adoption {
    return { ssr: this.ssr, parent, top }
  }

  /** The row's element becomes a component, so that its templates are views of a container in it. */
  private createSlotsHost(element: HTMLElement) {
    const ref = createComponent(VirtualizerSlots, {
      environmentInjector: this.environment,
      elementInjector: this.injector,
      hostElement: element,
    })
    // A component made on an element writes its version there; the server's HTML has none.
    element.removeAttribute('ng-version')
    this.appRef.attachView(ref.hostView)
    ref.changeDetectorRef.detectChanges()
    return ref
  }

  private destroySlot(slot: TemplateSlot<unknown>) {
    slot.view.destroy()
    slot.start?.remove()
  }

  private destroyRowSlots(entry: RowEntry) {
    for (const slot of entry.slots.splice(0)) this.destroySlot(slot)
    entry.slotsHost?.destroy()
    entry.slotsHost = null
  }

  private destroyRow(entry: RowEntry) {
    this.destroyRowSlots(entry)
    entry.part.dispose()
  }

  private destroySection(section: SectionEntry) {
    if (section.header) this.destroySlot(section.header)
    section.part.dispose()
  }

  private disposeTrailingPart() {
    this.trailingPart?.dispose()
    this.trailingPart = null
  }

  private destroyTrailing() {
    if (this.trailingSlot) this.destroySlot(this.trailingSlot)
    this.trailingSlot = null
    this.disposeTrailingPart()
  }

  private removeLayers() {
    this.spacer?.dispose()
    this.windowPart?.dispose()
    this.spacer = this.windowPart = null
  }

  private renderPadding(snapshot: VirtualizerRenderSnapshot) {
    const { host } = this
    const parent = host.parentNode
    if (!snapshot.enabled || !parent) {
      this.removePadding()
      return
    }
    if (!this.padding) {
      const make = () => {
        const body = markAdded(
          this.ssr.adopt<HTMLElement>(
            parent,
            'tbody',
            (candidate) => !candidate.hasAttribute('data-slot'),
          ) ?? this.doc.createElement('tbody'),
        )
        const part = new PartElement(
          this.root,
          'padding',
          'tr',
          this.doc,
          this.adoption(body, false),
        )
        if (part.element.parentNode !== body) body.appendChild(part.element)
        return { part, body }
      }
      const before = make()
      const after = make()
      this.padding = {
        before: before.part,
        after: after.part,
        bodies: [before.body, after.body],
      }
    }
    const [before, after] = this.padding.bodies
    this.padding.before.write({ key: 'before' })
    this.padding.after.write({ key: 'after' })
    if (host.previousSibling !== before) parent.insertBefore(before, host)
    if (host.nextSibling !== after) parent.insertBefore(after, host.nextSibling)
  }

  private removePadding() {
    if (this.padding) {
      this.padding.bodies.forEach((body) => body.remove())
      this.padding = null
    }
  }
}

/**
 * The Virtualizer's renderer: the rows are drawn into the Root from the controller's render
 * snapshot when an option or a template changes, and at once when the controller publishes one.
 */
export function injectVirtualizerRoot(owner: Owner): PartHooks {
  const root = injectRoot(virtualizerPrimitive)
  const channel = inject(VIRTUALIZER_HOST, { optional: true })
  const direction = injectDirection()
  const renderer = new VirtualizerRenderer(root, owner)
  effect(() => {
    void root.options!()
    void owner.itemTemplate()
    void owner.headerTemplate()
    void owner.trailing()
    untracked(() => renderer.render())
  })
  inject(DestroyRef).onDestroy(() => renderer.destroy())
  return {
    root,
    bound: () => renderer.mount(apiOf(root).controller),
    options: () => ({
      host: channel?.host ?? null,
      hostState: channel?.state() ?? null,
      direction: direction(),
      getItemKey: owner.getItemKey(),
      getGroupKey: owner.getGroupKey(),
      onEndReached: () => owner.endReached.emit(),
      onStartReached: () => owner.startReached.emit(),
      onRangeChange: (range: VirtualizerRange) => owner.rangeChange.emit(range),
    }),
  }
}
