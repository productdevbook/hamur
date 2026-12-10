import {
  ApplicationRef,
  ComponentRef,
  DestroyRef,
  ElementRef,
  EnvironmentInjector,
  InjectionToken,
  Injector,
  afterRenderEffect,
  computed,
  createComponent,
  effect,
  inject,
  inputBinding,
  signal,
  untracked,
} from '@angular/core'
import type {
  Provider,
  Signal,
  TemplateRef,
  ViewContainerRef,
  WritableSignal,
} from '@angular/core'
import { isJsonTreeViewContainerType } from '@hamur/ui-core'
import type { JsonTreeViewNode, JsonTreeViewType } from '@hamur/ui-core'
import { TreeNameCheck, checkJsonTreeViewParts } from '@hamur/ui-dom'
import type { JsonTreeViewTextPiece } from '@hamur/ui-dom'
import { jsonTreeViewPrimitive } from '@hamur/ui-dom/json-tree-view'
import type { JsonTreeViewApi, JsonTreeViewView } from '@hamur/ui-dom/json-tree-view'
import { injectDirection } from '../internals/direction'
import { injectModel } from '../internals/instanceModel'
import { injectOptimistic } from '../internals/optimistic'
import { derived, injectRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import { injectSlotElement } from '../internals/slotElement'
import { useHostPresence } from '../internals/presence'
import { injectSsrState, markAdded } from '../internals/ssr'
import { injectNaming } from '../internals/tagParts'
import { provideVirtualizerHost } from '../internals/virtualizerHost'
import { placeAfter } from '../tree/hiddenInputs'
import type { TreeItemContentState, TreeItemToggleState } from '../tree'
import {
  createTreeHostChannel,
  injectTreeItem,
  injectTreeItemContext,
  injectTreeItemPart,
  injectTreeRows,
  TREE_ITEM,
} from '../tree/treeParts'
import { Virtualizer } from '../virtualizer'
import { NodeViews, replaceContent, sameNodes } from './views'
import type { JsonTreeViewTemplateContext } from './views'
import { JsonTreeViewWindow } from './window'

const EMPTY: readonly never[] = []
const ready$ = new WeakMap<HTMLElement, () => void>()

/** The Root's inputs are bound: what the effects read before is not what the server renders. */
export const markJsonTreeViewReady = (host: HTMLElement) => ready$.get(host)?.()

/** What the parts of a JSON Tree View read from its Root. */
export interface JsonTreeViewContext {
  readonly root: Root
  /** The row template, set by `hamurJsonTreeViewItemTemplate`. */
  readonly template: WritableSignal<TemplateRef<JsonTreeViewTemplateContext> | null>
  /** The anchor the top-level rows are inserted before (the template's comment). */
  readonly templateAnchor: WritableSignal<Node | null>
  /** The template's view container, where the top-level rows are created. */
  readonly templateContainer: WritableSignal<ViewContainerRef | null>
  /** Set by a renderer that makes the rows itself (the neutral layer), instead of a template. */
  readonly customRows: WritableSignal<boolean>
  readonly isVirtualized: Signal<boolean>
  readonly revision: Signal<unknown>
  readonly shownRoots: Signal<JsonTreeViewNode[]>
  readonly rows: Signal<readonly { value: unknown }[]>
  readonly empty: Signal<boolean>
  readonly filtering: Signal<boolean>
  readonly nodes: Signal<unknown>
  getMembers(node: JsonTreeViewNode): JsonTreeViewNode[]
  nodeOf(row: { value: unknown }): JsonTreeViewNode | undefined
  isShown(id: string): boolean
  readonly json: () => JsonTreeViewApi['json']
}

export const JSON_TREE_VIEW = new InjectionToken<JsonTreeViewContext>('BaseUiJsonTreeView')

export const provideJsonTreeViewContext: Provider = {
  provide: JSON_TREE_VIEW,
  useFactory: () => ({}) as JsonTreeViewContext,
}

export function injectJsonTreeViewRootContext(): JsonTreeViewContext {
  const context = inject(JSON_TREE_VIEW, { optional: true })
  if (context === null) {
    throw new Error(
      'Base UI: JsonTreeViewRootContext is missing. JsonTreeView parts must be placed within ' +
        '<JsonTreeView.Root>.',
    )
  }
  return context
}

/** The Virtualizer host a `Virtualizer` among the tree's children registers with. */
export const provideJsonTreeViewVirtualizerHost: Provider[] = provideVirtualizerHost(() => {
  const root = inject(tokenOf(jsonTreeViewPrimitive))
  const rows = injectTreeRows(root)
  return createTreeHostChannel(root, 'JsonTreeView', () => ({ collection: rows() as never }))
})

const api = (root: Root) => instanceOf(root).api as unknown as JsonTreeViewApi

/**
 * The Root renders the rows from the row template, the status region, the type descriptions and
 * the text of an empty search. It binds after the items inside it.
 */
export function injectJsonTreeViewRoot(owner: Owner): PartHooks {
  const root = injectRoot(jsonTreeViewPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const appRef = inject(ApplicationRef)
  const injector = inject(Injector)
  const environmentInjector = inject(EnvironmentInjector)
  const ssr = injectSsrState()
  const direction = injectDirection()
  const optimistic = injectOptimistic(root, owner, 'expanded', 'value')
  const context = inject(JSON_TREE_VIEW)
  const model = injectModel(root, (state, options) => {
    const view = state as JsonTreeViewView
    const given = options as { value: unknown; query?: string; virtualized: boolean }
    void [view.revision, view.expanded, view.mounted]
    void [given.value, given.query, (options as { queryTarget?: unknown }).queryTarget]
    void [(options as { sortKeys?: unknown }).sortKeys, (options as { labels?: unknown }).labels]
    const json = api(root)
    return {
      virtualized: Boolean(given.virtualized) || view.hostActive,
      empty: json.json.isEmpty(),
      filtering: Boolean(given.query),
      roots: json.getRoots(),
      noMatches: json.getLabels().noMatches,
      descriptions: json.getDescriptions(),
    }
  })
  // What the parts' texts read: the value, the query, the key order and the labels.
  const texts = derived(root, (instance, tracker) => {
    const given = instance.view(tracker).options as Record<string, unknown>
    void [given.value, given.query, given.queryTarget, given.sortKeys, given.labels]
    return null
  })
  const revision = computed(() => texts())
  const isVirtualized = computed(() => model().value.virtualized)
  const template = signal<TemplateRef<JsonTreeViewTemplateContext> | null>(null)
  const templateAnchor = signal<Node | null>(null)
  const templateContainer = signal<ViewContainerRef | null>(null)
  const customRows = signal(false)
  const rows = injectTreeRows(root)
  const shownRoots = computed(() => model().value.roots, { equal: sameNodes })
  const noMatches = computed(() => model().value.noMatches)
  const descriptionItems = computed(() => model().value.descriptions, {
    equal: (a, b) => JSON.stringify(a) === JSON.stringify(b),
  })
  Object.assign(context, {
    root,
    template,
    templateAnchor,
    templateContainer,
    customRows,
    isVirtualized,
    revision,
    shownRoots,
    rows,
    empty: computed(() => model().value.empty),
    filtering: computed(() => model().value.filtering),
    nodes: computed(() => untracked(() => api(root).json.getNodes())),
    json: () => api(root).json,
    getMembers: (node) => api(root).getMembers(node),
    nodeOf: (row) => api(root).getNode(row.value),
    isShown: (id) => api(root).isShown(id),
  } satisfies JsonTreeViewContext)

  const status = injectSlotElement(root, 'status', 'div', host.parentNode)
  const descriptions = injectSlotElement(root, 'descriptions', 'div', host.parentNode)
  const empty = injectSlotElement(root, 'empty', 'div', host)
  effect(() => {
    untracked(() => {
      placeAfter(host, status.element)
      placeAfter(host, descriptions.element, status.element)
    })
  })
  effect(() => {
    const items = descriptionItems()
    const renderer = host.ownerDocument
    untracked(() => {
      const kept = Array.from(descriptions.element.children)
      replaceContent(
        descriptions.element,
        items.map((description, index) => {
          const span = markAdded(
            (kept[index] as HTMLElement | undefined) ??
              ssr.adopt<HTMLElement>(descriptions.element, 'span') ??
              renderer.createElement('span'),
          )
          if (description.id) span.id = description.id
          else span.removeAttribute('id')
          if (span.textContent !== description.text) span.textContent = description.text
          return span
        }),
      )
    })
  })
  const ready = signal(false)
  ready$.set(host, () => {
    ready.set(true)
    // What the server evaluated before the inputs were bound is stale: nothing watches it there.
    root.revision.update((count) => count + 1)
  })
  effect(() => {
    if (!ready()) return
    const shown = empty.present()
    const text = noMatches()
    untracked(() => {
      empty.element.textContent = text
      if (shown && empty.element.parentNode !== host) host.appendChild(empty.element)
      else if (!shown) empty.element.remove()
    })
  })

  effect(() => {
    const custom = customRows()
    const current = template()
    if (!ssr.mounted()) return
    untracked(() =>
      checkJsonTreeViewParts({
        part: 'Root',
        value: current || custom ? () => null : undefined,
      }),
    )
  })

  const rootViews = new NodeViews(() => templateContainer())
  effect(() => {
    const current = template()
    templateContainer()
    const nodes = isVirtualized() ? EMPTY : shownRoots()
    untracked(() => rootViews.sync(current, nodes as JsonTreeViewNode[]))
  })

  let windowRef: ComponentRef<JsonTreeViewWindow> | null = null
  const destroyWindow = () => {
    if (windowRef) {
      appRef.detachView(windowRef.hostView)
      windowRef.destroy()
      windowRef.location.nativeElement.remove()
      windowRef = null
    }
  }
  effect(() => {
    const windowed = Boolean(owner.virtualized()) && template() !== null
    templateAnchor()
    untracked(() => {
      if (!windowed) {
        destroyWindow()
        return
      }
      if (windowRef) return
      const element = markAdded(
        ssr.adopt<HTMLElement>(host, 'div', (candidate) => candidate.getAttribute('data-slot') === 'virtualizer') ??
          host.ownerDocument.createElement('div'),
      )
      host.insertBefore(element, templateAnchor())
      windowRef = createComponent(JsonTreeViewWindow, {
        environmentInjector,
        elementInjector: injector,
        hostElement: element,
        directives: [{ type: Virtualizer, bindings: [inputBinding('scrollElement', () => null)] }],
      })
      appRef.attachView(windowRef.hostView)
      windowRef.changeDetectorRef.detectChanges()
    })
  })

  const nameCheck = new TreeNameCheck()
  afterRenderEffect(() => {
    void model()
    nameCheck.check(host.getAttribute('aria-labelledby') || host.getAttribute('aria-label'))
  })
  inject(DestroyRef).onDestroy(() => {
    nameCheck.dispose()
    destroyWindow()
    rootViews.clear()
  })

  return {
    root,
    ownField: true,
    late: true,
    options: () => ({
      ...optimistic(),
      direction: direction(),
      baseId: (owner.id() as string | undefined) ?? root.id,
      getCopyText: owner.getCopyText(),
      onMatchCountChange: (count: number) => owner.matchCountChange.emit(count),
      onItemCopy: (details: unknown) => owner.itemCopy.emit(details),
      onHighlightChange: (node: unknown) => owner.highlightChange.emit(node),
    }),
    props: injectNaming(host),
  }
}

interface Owner {
  [member: string]: any
}

/** The query as the Root reads it: `null` and `undefined` are an empty one. */
export const toQuery = (value: string | null | undefined) => value ?? ''

/** The Item: Tree's, for the node its row is for. */
export function injectJsonTreeViewItem(owner: Owner): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const hooks = injectTreeItem(owner, {
    primitive: jsonTreeViewPrimitive,
    value: () => (owner.node() as JsonTreeViewNode | undefined)?.id,
    extra: () => ({ node: owner.node() }),
  })
  Object.assign(inject(TREE_ITEM), {
    node: computed(() => owner.node() as JsonTreeViewNode | undefined),
  })
  effect(() => {
    const current = owner.node()
    untracked(() => checkJsonTreeViewParts({ part: 'Item', value: current }))
  })
  useHostPresence(host, () => owner.node() != null, 'JsonTreeViewItem')
  return hooks
}

/** A part placed in an Item: Tree's, on this Root's instance. */
export const injectJsonTreeViewItemPart = (owner?: object): PartHooks =>
  injectTreeItemPart(owner, jsonTreeViewPrimitive)

const writePieces = (host: HTMLElement, pieces: readonly JsonTreeViewTextPiece[]) => {
  const doc = host.ownerDocument
  replaceContent(
    host,
    pieces.map((piece) => {
      if (!piece.match) return doc.createTextNode(piece.text)
      const mark = doc.createElement('mark')
      mark.textContent = piece.text
      return mark
    }),
  )
}

/** Writes the part's text from the node of its row, after each change of the value or the query. */
function injectNodeText(
  write: (host: HTMLElement, json: JsonTreeViewApi['json'], node: JsonTreeViewNode) => void,
): PartHooks {
  const root = injectRoot(jsonTreeViewPrimitive)
  const part = injectJsonTreeViewItemPart()
  const item = injectTreeItemContext()
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const context = injectJsonTreeViewRootContext()
  effect(() => {
    void context.revision()
    const id = item.row().value
    untracked(() => {
      const node = api(root).getNode(id)
      if (node) write(host, api(root).json, node)
    })
  })
  return part
}

export const injectJsonTreeViewKey = (_owner?: object) =>
  injectNodeText((host, json, node) => writePieces(host, json.getKeyPieces(node)))

export const injectJsonTreeViewValue = (_owner?: object) =>
  injectNodeText((host, json, node) => writePieces(host, json.getValuePieces(node)))

export const injectJsonTreeViewCount = (_owner?: object) =>
  injectNodeText((host, json, node) => {
    host.textContent = json.getCountText(node)
  })

export { isJsonTreeViewContainerType }
export type { JsonTreeViewType }

/** A member of the Root's context, as a member of the Root. */
export const fromContext = <K extends keyof JsonTreeViewContext>(_owner: object, key: K) =>
  injectJsonTreeViewRootContext()[key]

/** The JSON controller, made from the options when first read. */
export function injectJsonController() {
  const context = injectJsonTreeViewRootContext()
  return () => context.json()
}

export { provideTreeItem } from '../tree/treeParts'

/** The states of the primitive's ItemContent and ItemToggle, which are Tree's. */
export type JsonItemContentState = TreeItemContentState
export type JsonItemToggleState = TreeItemToggleState
