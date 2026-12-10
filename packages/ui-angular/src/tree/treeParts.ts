import {
  ElementRef,
  InjectionToken,
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core'
import type { Provider, Signal } from '@angular/core'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { activeElement, contains } from '@hamur/ui-utils/shadowDom'
import { jsonTreeViewPrimitive } from '@hamur/ui-dom/json-tree-view'
import {
  TreeFieldLink,
  TreeNameCheck,
  checkTreeGroup,
  getTreeGroupAnimationOverride,
  getTreeHiddenInputs,
  getTreeRowInfo,
  isTreeRowOn,
  treeGroupPrimitive,
  treeOptionsOf,
  treePrimitive,
  treeValueOf,
} from '@hamur/ui-dom/tree'
import type { TreeApi, TreeItemRow, TreeOptions, TreeView } from '@hamur/ui-dom/tree'
import { createVirtualizerHost, getVirtualizerValueKey } from '@hamur/ui-dom/virtualizer-host'
import type { VirtualizerHost } from '@hamur/ui-dom/virtualizer-host'
import { injectDirection } from '../internals/direction'
import { injectFieldContext } from '../internals/fieldContext'
import { injectFormContext } from '../internals/formContext'
import { newKey } from '../internals/ids'
import { injectModel } from '../internals/instanceModel'
import { injectLabelable } from '../internals/labelable'
import { injectOptimistic } from '../internals/optimistic'
import { injectRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import type { Primitive } from '@hamur/ui-core/primitive/index'
import { plain } from '../internals/primitiveForm'
import { lazy } from '../internals/refs'
import { injectSlotElement } from '../internals/slotElement'
import { injectSsrState } from '../internals/ssr'
import { injectNaming } from '../internals/tagParts'
import { useTransitionStatus } from '../internals/transition'
import { injectVirtualizerItem, provideVirtualizerHost } from '../internals/virtualizerHost'
import type { VirtualizerHostChannel } from '../internals/virtualizerHost'
import { FieldsetRoot } from '../fieldset/parts'
import { placeAfter, useTreeHiddenInputs } from './hiddenInputs'

interface Owner {
  [member: string]: any
}

export const toOptionalBoolean = (value: unknown) =>
  value === undefined ? undefined : booleanAttribute(value)

/** What an Item shares with the parts and the Items inside it. */
export interface TreeItemContext {
  row: Signal<TreeItemRow>
}

/** What a Group tells the Items inside it: whether it is in the document. */
export interface TreeGroupContext {
  shown: Signal<boolean>
}

export const TREE_ITEM = new InjectionToken<TreeItemContext>('BaseUiTreeItem')
export const TREE_GROUP = new InjectionToken<TreeGroupContext>('BaseUiTreeGroup')

const EMPTY: readonly unknown[] = Object.freeze([])
const getItemKey = (row: { value: unknown }, index: number) =>
  getVirtualizerValueKey(row.value, index)

/** The rows a Virtualizer renders: the visible rows while one is active and `items` given. */
export function injectTreeRows(root: Root) {
  const rows = injectModel(root, (state, options) => {
    const view = state as TreeView
    void [view.revision, view.expanded]
    return view.hostActive && treeOptionsOf(view, options as TreeOptions).items
      ? (instanceOf(root).api as unknown as TreeApi).controller.getRows()
      : EMPTY
  })
  return computed(() => rows().value as readonly { value: unknown }[])
}

/** The Virtualizer host of a tree instance, shared with a `Virtualizer` among the tree's children. */
export function createTreeHostChannel(
  root: Root,
  componentName: string,
  state: () => Partial<ReturnType<VirtualizerHostChannel['state']>>,
): VirtualizerHostChannel {
  let host: VirtualizerHost | undefined
  return {
    // The instance is made from the inputs, which are bound after the items are created.
    get host() {
      return (host ??= createVirtualizerHost({
        componentName,
        itemAria: 'none',
        registry: (instanceOf(root).api as unknown as TreeApi).virtualizer,
        getItemKey,
      }))
    },
    state: computed(() => ({
      collection: [] as never,
      groups: null,
      activeItem: null,
      columns: null,
      ...state(),
    })),
  }
}

export const provideTreeVirtualizerHost: Provider[] = provideVirtualizerHost(() => {
  const root = inject(tokenOf(treePrimitive))
  const rows = injectTreeRows(root)
  return createTreeHostChannel(root, 'Tree', () => ({ collection: rows() as never }))
})

/**
 * The Root is its Field's control (`TreeFieldLink`). The status region, the shared input the
 * Field validates and one hidden input per value follow it, and the development check reads its
 * name. It binds after the items inside it.
 */
export function injectTreeRoot(owner: Owner): PartHooks {
  const root = injectRoot(treePrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const direction = injectDirection()
  const optimisticValue = injectOptimistic(root, owner, 'value')
  const optimisticExpanded = injectOptimistic(root, owner, 'expanded', 'value')
  const fieldContext = injectFieldContext()
  const own = plain(fieldContext)
  const field = new Proxy(own, { get: (_, key) => own[key === 'name' ? 'nameProp' : key] })
  const form = injectFormContext()
  const labelable = injectLabelable()
  const scope = labelable.provided ? plain(labelable) : { ...plain(labelable) }
  const fieldset = inject(FieldsetRoot, { optional: true })
  const api = () => instanceOf(root).api as unknown as TreeApi
  const model = injectModel(root, (state, options) => {
    const view = state as TreeView
    const current = options as TreeOptions
    void view.revision
    return {
      value: treeValueOf(view, current),
      form: current.cascade && current.multiple ? api().controller.getFormValue() : undefined,
      multiple: current.multiple,
      cascade: current.cascade && current.multiple,
      required: current.required,
      readOnly: current.readOnly,
      name: current.name,
      itemToStringValue: current.itemToStringValue,
      disabled: Boolean(view.field.disabled || current.disabled),
    }
  })
  const id = computed(() => (owner.id() as string | undefined) ?? root.id)
  const input = computed(() => ({
    id: id(),
    field,
    form,
    labelable: scope,
    scope: undefined,
    legendId: fieldset?.legendId(),
  }))
  const link = lazy(() => new TreeFieldLink(instanceOf(root)))
  effect(() => {
    link().write(input())
    untracked(() => root.revision.update((count) => count + 1))
  })
  afterRenderEffect(() => {
    const next = input()
    void model()
    void root.options!()
    link().sync(next)
  })

  const status = injectSlotElement(root, 'status', 'div')
  effect(() => untracked(() => placeAfter(host, status.element)))
  const name = computed(() => fieldContext.name() ?? model().value.name)
  const disabled = computed(() => Boolean(fieldContext.disabled()) || model().value.disabled)
  const hidden = computed(() => {
    const { value, form: formValue, multiple, cascade, required, itemToStringValue } = model().value
    return getTreeHiddenInputs({
      value: cascade && multiple ? formValue : value,
      multiple,
      name: name(),
      id: id(),
      required,
      itemToStringValue,
    })
  })
  useTreeHiddenInputs({
    host,
    anchor: () => status.element,
    controller: { syncForm: (element) => api().controller.syncForm(element) },
    field: fieldContext,
    hidden,
    disabled,
    readOnly: () => model().value.readOnly,
    required: () => model().value.required,
    name,
    form: () => owner.form() as string | undefined,
    inputRef: () => owner.inputRef(),
    onFocus: () => api().controller.focusTabStop(),
  })

  const nameCheck = new TreeNameCheck()
  afterRenderEffect(() => {
    void model()
    nameCheck.check(
      labelable.labelId() ??
        fieldset?.legendId() ??
        host.getAttribute('aria-labelledby') ??
        host.getAttribute('aria-label'),
    )
  })
  const naming = injectNaming(host)
  return {
    root,
    ownField: true,
    late: true,
    options: () => ({
      ...optimisticValue(),
      ...optimisticExpanded(),
      direction: direction(),
      isItemEqualToValue: owner.isItemEqualToValue(),
      itemToStringLabel: owner.itemToStringLabel(),
      itemToStringValue: owner.itemToStringValue(),
      isItemDisabled: owner.isItemDisabled(),
      getItemChildren: owner.getItemChildren(),
      loadChildren: owner.loadChildren(),
      canMove: owner.canMove(),
      onLoadChildrenError: (item: unknown, error: unknown) =>
        owner.loadChildrenError.emit({ item, error }),
      onHighlightChange: (next: unknown) => owner.highlightChange.emit(next),
      onItemMove: (move: unknown, details: unknown) => owner.itemMove.emit({ move, details }),
    }),
    props: naming,
  }
}

/** The tree's engine, made from the options when first read. */
export function injectTreeController() {
  const root = inject(tokenOf(treePrimitive))
  return () => (instanceOf(root).api as unknown as TreeApi).controller
}

const sameRow = (a: TreeItemRow, b: TreeItemRow) =>
  a.key === b.key &&
  Object.is(a.value, b.value) &&
  a.level === b.level &&
  a.active === b.active &&
  a.contentId === b.contentId

/** The Item: its row for the parts and the Items inside it. */
export const provideTreeItem: Provider = {
  provide: TREE_ITEM,
  useFactory: () => ({}) as TreeItemContext,
}

export function injectTreeItem(
  owner: Owner,
  config: {
    primitive?: Primitive
    value?: () => unknown
    extra?: () => Record<string, unknown>
  } = {},
): PartHooks {
  const root = injectRoot(config.primitive ?? treePrimitive)
  const valueOf = config.value ?? (() => owner.value())
  const parent = inject(TREE_ITEM, { optional: true, skipSelf: true })
  const group = inject(TREE_GROUP, { optional: true })
  const virtualRow = injectVirtualizerItem()
  const key = newKey()
  const contentId = `base-ui-${key}-content`
  const row = computed(
    () => ({
      key,
      value: valueOf() ?? null,
      level: parent ? parent.row().level + 1 : 1,
      active: Boolean(owner.active?.()),
      contentId,
    }),
    { equal: sameRow },
  )
  Object.assign(inject(TREE_ITEM), { row } satisfies TreeItemContext)
  // Early, so the items of a large tree register before the parts watch the state they change.
  return {
    root,
    early: true,
    present: () => group?.shown() ?? true,
    props: () => ({
      ...config.extra?.(),
      key,
      index: owner.index?.() ?? virtualRow?.().index,
      parent: parent ? parent.row().value : null,
      level: row().level,
      contentId,
      virtual: virtualRow != null,
    }),
  }
}

export function injectTreeItemContext() {
  const context = inject(TREE_ITEM, { optional: true })
  if (context === null) {
    throw new Error(
      'Base UI: TreeItemContext is missing. Tree item parts must be placed within <Tree.Item>.',
    )
  }
  return context
}

/** A part placed in an Item: its own key and the Item's row. */
export function injectTreeItemPart(
  _owner?: object,
  primitive: Primitive = treePrimitive,
): PartHooks {
  const root = injectRoot(primitive)
  const item = injectTreeItemContext()
  const key = newKey()
  return { root, props: () => ({ key, row: item.row() }) }
}

/** The indicator keeps its element until its exit animation ends. */
export function injectTreeItemIndicator(owner: Owner): PartHooks {
  const root = injectRoot(treePrimitive)
  const item = injectTreeItemContext()
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const key = newKey()
  const on = injectModel(root, (state, options) =>
    isTreeRowOn(state as TreeView, options as TreeOptions, item.row()),
  )
  const { mounted, transitionStatus } = useTransitionStatus(
    () => on().value,
    () => host,
  )
  return {
    root,
    props: () => ({
      key,
      row: item.row(),
      keepMounted: Boolean(owner.keepMounted()) || mounted(),
      transitionStatus: transitionStatus(),
    }),
  }
}

/** The tree a Group belongs to: Tree's own, TreeSelect's or JSON Tree View's. */
function injectGroupTree(): Root {
  const found = inject(tokenOf(treePrimitive), { optional: true })
  if (found) return found
  return inject(tokenOf(jsonTreeViewPrimitive))
}

/** What a Group tells the Items inside it. */
export const provideTreeGroup: Provider = {
  provide: TREE_GROUP,
  useFactory: () => ({}) as TreeGroupContext,
}

/**
 * A Group is a Collapsible of its own (`treeGroupPrimitive`) open while its Item is expanded. It
 * registers with the tree while it is rendered, warns outside an Item, and tells the Items inside
 * it whether it is in the document.
 */
export function injectTreeGroup(owner: Owner): PartHooks {
  const tree = injectGroupTree()
  const item = inject(TREE_ITEM, { optional: true })
  const parent = inject(TREE_GROUP, { optional: true, skipSelf: true })
  const group = inject(tokenOf(treeGroupPrimitive))
  const server = injectSsrState().server
  if (!server) afterNextRender(() => checkTreeGroup(item !== null))
  effect((onCleanup) => {
    const row = item?.row()
    if (!row) return
    onCleanup(untracked(() => (instanceOf(tree).api as unknown as TreeApi).registerGroup(row.key)))
  })
  const shown = computed(() => {
    const { open, transitionStatus } = owner.state() as { open: boolean; transitionStatus: string }
    const rendered =
      open ||
      transitionStatus === 'ending' ||
      Boolean(owner.keepMounted()) ||
      Boolean(owner.hiddenUntilFound())
    return rendered && (parent?.shown() ?? true)
  })
  Object.assign(inject(TREE_GROUP), { shown } satisfies TreeGroupContext)
  // Before the presence effect takes the group out of the document: the focus inside it goes to its item.
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  effect(() => {
    if (shown()) return
    untracked(() => {
      if (!contains(host, activeElement(ownerDocument(host)))) return
      host.parentElement?.closest<HTMLElement>('[role="treeitem"]')?.focus({ preventScroll: true })
    })
  })
  // The group reads its item's expansion through a link the Angular tracker does not follow.
  const expanded = injectModel(tree, (state, options) =>
    item ? getTreeRowInfo(state as TreeView, options as TreeOptions, item.row()).expanded : false,
  )
  const itemExpanded = computed(() => expanded().value)
  effect(() => {
    void itemExpanded()
    untracked(() => group.revision.update((count) => count + 1))
  })
  // The items bind while the group is in the document, which its presence effect has just made so.
  afterRenderEffect(() => {
    void shown()
    untracked(() => (instanceOf(tree).api as unknown as TreeApi).controller.itemChanged())
  })
  return {
    root: group,
    options: () => ({ root: instanceOf(tree), row: item?.row() }),
    style: () => getTreeGroupAnimationOverride(instanceOf(group)),
  }
}
