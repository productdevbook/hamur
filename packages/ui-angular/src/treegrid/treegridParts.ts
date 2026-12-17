import {
  ElementRef,
  InjectionToken,
  afterEveryRender,
  afterRenderEffect,
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core'
import type { Provider, Signal } from '@angular/core'
import type { TreeRow } from '@hamur/ui-core'
import type { TreegridSection } from '@hamur/ui-dom/treegrid'
import {
  getTreegridCheckboxInfo,
  getTreegridRows,
  treegridPrimitive,
} from '@hamur/ui-dom/treegrid-primitive'
import type {
  TreegridApi,
  TreegridCheckboxPart,
  TreegridHeaderPart,
  TreegridOptions,
  TreegridRowPart,
  TreegridView,
} from '@hamur/ui-dom/treegrid-primitive'
import { createVirtualizerHost, getVirtualizerValueKey } from '@hamur/ui-dom/virtualizer-host'
import { injectDirection } from '../internals/direction'
import { newKey } from '../internals/ids'
import { injectModel } from '../internals/instanceModel'
import { injectOptimistic } from '../internals/optimistic'
import { injectRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { injectSlotElement } from '../internals/slotElement'
import { injectNaming } from '../internals/tagParts'
import { useTransitionStatus } from '../internals/transition'
import { injectVirtualizerItem, provideVirtualizerHost } from '../internals/virtualizerHost'
import { placeAfter } from '../tree/hiddenInputs'

interface Owner {
  [member: string]: any
}

const getItemKey = (row: { value: unknown }, index: number) =>
  getVirtualizerValueKey(row.value, index)

/** What a Header, Body or Footer tells its rows. */
interface SectionContext {
  section: TreegridSection
}

const TREEGRID_SECTION = new InjectionToken<SectionContext>('BaseUiTreegridSection')
const section = (value: TreegridSection): Provider => ({
  provide: TREEGRID_SECTION,
  useValue: { section: value },
})
export const provideTreegridHeader = section('header')
export const provideTreegridBody = section('body')
export const provideTreegridFooter = section('footer')

const BODY: SectionContext = { section: 'body' }

function injectSectionContext(part: string, inBody = false) {
  const context = inject(TREEGRID_SECTION, { optional: true })
  if (context === null) {
    if (inBody) return BODY
    throw new Error(
      `Base UI: TreegridSectionContext is missing. <Treegrid.${part}> must be placed within ` +
        '<Treegrid.Header>, <Treegrid.Body> or <Treegrid.Footer>.',
    )
  }
  return context
}

interface RowContext {
  row: Signal<TreegridRowPart>
}
const TREEGRID_ROW = new InjectionToken<RowContext>('BaseUiTreegridRow')
/** The Row, and the Empty row, tell the parts inside them their row. */
export const provideTreegridRow: Provider = {
  provide: TREEGRID_ROW,
  useFactory: () => ({}) as RowContext,
}

function injectRowContext(part: string) {
  const context = inject(TREEGRID_ROW, { optional: true })
  if (context === null) {
    throw new Error(
      `Base UI: TreegridRowContext is missing. <Treegrid.${part}> must be placed within ` +
        '<Treegrid.Row>.',
    )
  }
  return context
}

interface ColumnHeaderContext {
  header: Signal<TreegridHeaderPart>
}
const TREEGRID_COLUMN_HEADER = new InjectionToken<ColumnHeaderContext>('BaseUiTreegridColumnHeader')
export const provideTreegridColumnHeader: Provider = {
  provide: TREEGRID_COLUMN_HEADER,
  useFactory: () => ({}) as ColumnHeaderContext,
}

function injectColumnHeaderContext(part: string) {
  const context = inject(TREEGRID_COLUMN_HEADER, { optional: true })
  if (context === null) {
    throw new Error(
      `Base UI: TreegridColumnHeaderContext is missing. <Treegrid.${part}> must be placed ` +
        'within <Treegrid.ColumnHeader>.',
    )
  }
  return context
}

interface CheckboxContext {
  checkbox: Signal<TreegridCheckboxPart>
}
const TREEGRID_CHECKBOX = new InjectionToken<CheckboxContext>('BaseUiTreegridCheckbox')
export const provideTreegridCheckbox: Provider = {
  provide: TREEGRID_CHECKBOX,
  useFactory: () => ({}) as CheckboxContext,
}

const apiOf = (root: ReturnType<typeof injectRoot>) =>
  instanceOf(root).api as unknown as TreegridApi

/** The visible rows, in order: what the Body renders and a Virtualizer windows. */
export function injectTreegridRows() {
  const root = injectRoot(treegridPrimitive)
  const rows = injectModel(root, (state, options) => {
    const view = state as TreegridView
    void [view.revision, view.expanded]
    return getTreegridRows(view, options as TreegridOptions)
  })
  return computed(() => rows().value as readonly TreeRow[])
}

/** The Virtualizer host a `Virtualizer` among the treegrid's children registers with. */
export const provideTreegridVirtualizerHost: Provider[] = provideVirtualizerHost(() => {
  const root = inject(tokenOf(treegridPrimitive))
  const rows = injectTreegridRows()
  let host: ReturnType<typeof createVirtualizerHost> | undefined
  return {
    // The instance is made from the inputs, which are bound after the parts are created.
    get host() {
      return (host ??= createVirtualizerHost({
        componentName: 'Treegrid',
        itemAria: 'none',
        layout: 'table',
        registry: apiOf(root).virtualizer,
        getItemKey,
      }))
    },
    state: computed(() => ({
      collection: rows() as never,
      groups: null,
      activeItem: null,
      columns: null,
    })),
  }
})

/**
 * The status region is the treegrid's next sibling. The development checks and the row order run
 * after the Root renders.
 */
export function injectTreegridRoot(owner: Owner): PartHooks {
  const root = injectRoot(treegridPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const direction = injectDirection()
  const optimisticValue = injectOptimistic(root, owner, 'value')
  const optimisticExpanded = injectOptimistic(root, owner, 'expanded', 'value')
  const optimisticSort = injectOptimistic(root, owner, 'sort', 'value')
  const naming = injectNaming(host, false)
  const model = injectModel(root, (state, options) => {
    const view = state as TreegridView
    void [view.revision, view.sort, view.value, view.expanded, view.mounted]
    void (options as TreegridOptions).items
    return null
  })
  const status = injectSlotElement(root, 'status', 'div')
  effect(() => untracked(() => placeAfter(host, status.element)))
  afterRenderEffect(() => {
    void model()
    void root.options!()
    untracked(() => apiOf(root).sync())
  })
  // Rows a sort moved keep their registrations: the document order is read again.
  afterEveryRender(() => apiOf(root).controller.invalidateOrder())
  return {
    root,
    options: () => ({
      ...optimisticValue(),
      ...optimisticExpanded(),
      ...optimisticSort(),
      direction: direction(),
      getItemChildren: owner.getItemChildren(),
      itemToStringLabel: owner.itemToStringLabel(),
      itemToStringValue: owner.itemToStringValue(),
      isItemEqualToValue: owner.isItemEqualToValue(),
      isItemDisabled: owner.isItemDisabled(),
      isItemSelectable: owner.isItemSelectable(),
      loadChildren: owner.loadChildren(),
      onLoadChildrenError: (item: unknown, error: unknown) =>
        owner.loadChildrenError.emit({ item, error }),
    }),
    props: naming,
  }
}

/** A part with a key of its own. */
export function injectTreegridKeyed(_owner?: object): PartHooks {
  const root = injectRoot(treegridPrimitive)
  const key = newKey()
  return { root, props: () => ({ key }) }
}

const sameRow = (a: TreegridRowPart, b: TreegridRowPart) =>
  a.key === b.key &&
  a.section === b.section &&
  a.row === b.row &&
  a.index === b.index &&
  a.columnStart === b.columnStart &&
  a.columnEnd === b.columnEnd

/**
 * A Row tells its parts its `TreegridRowPart`. A Virtualizer's row gives it its index, its
 * style, its `data-index` and the ref that measures it.
 */
export function injectTreegridRow(owner: Owner): PartHooks {
  const root = injectRoot(treegridPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const outer = inject(TREEGRID_SECTION, { optional: true })?.section
  const virtualRow = injectVirtualizerItem(outer !== 'header' && outer !== 'footer')
  const { section: own } = injectSectionContext('Row', virtualRow != null)
  const key = newKey()
  const index = computed(() => (owner.index() as number | undefined) ?? virtualRow?.().index)
  const row = computed<TreegridRowPart>(
    () => ({
      key,
      section: own,
      row: owner.row(),
      index: index(),
      columnStart: virtualRow?.().props.columnStart,
      columnEnd: virtualRow?.().props.columnEnd,
    }),
    { equal: sameRow },
  )
  Object.assign(inject(TREEGRID_ROW), { row } satisfies RowContext)
  if (virtualRow) {
    effect(() => {
      const dataIndex = virtualRow()['elementProps']['data-index']
      untracked(() => host.setAttribute('data-index', String(dataIndex)))
    })
    let measure: ((element: Element | null) => void) | undefined
    effect(() => {
      const ref = virtualRow().elementProps['ref'] as typeof measure
      untracked(() => {
        if (ref !== measure) {
          measure?.(null)
          measure = ref
          ref?.(host)
        }
      })
    })
    inject(DestroyRef).onDestroy(() => measure?.(null))
  }
  return {
    root,
    props: () => ({ key, section: own, index: index() }),
    style: () => virtualRow?.().elementProps['style'] as Record<string, unknown> | undefined,
  }
}

function cellOf(part: string) {
  const root = injectRoot(treegridPrimitive)
  const { row } = injectRowContext(part)
  const key = newKey()
  return { key, row, hooks: { root, props: () => ({ key, row: row() }) } satisfies PartHooks }
}

export const injectTreegridCell = (_owner?: object) => cellOf('Cell').hooks
export const injectTreegridRowHeader = (_owner?: object) => cellOf('RowHeader').hooks

/** The ColumnHeader tells its SortTrigger and SortIndicator its key and column. */
export function injectTreegridColumnHeader(owner: Owner): PartHooks {
  const { key, hooks } = cellOf('ColumnHeader')
  const header = computed<TreegridHeaderPart>(() => ({ key, column: owner.column() }), {
    equal: (a, b) => a.key === b.key && a.column === b.column,
  })
  Object.assign(inject(TREEGRID_COLUMN_HEADER), { header } satisfies ColumnHeaderContext)
  return hooks
}

function injectHeaderPart(part: string): PartHooks {
  const root = injectRoot(treegridPrimitive)
  const { header } = injectColumnHeaderContext(part)
  const key = newKey()
  return { root, props: () => ({ key, header: header() }) }
}

export const injectTreegridSortTrigger = (_owner?: object) => injectHeaderPart('SortTrigger')
export const injectTreegridSortIndicator = (_owner?: object) => injectHeaderPart('SortIndicator')

const sameCheckbox = (a: TreegridCheckboxPart, b: TreegridCheckboxPart) =>
  a.kind === b.kind && a.row === b.row && a.disabled === b.disabled

export function injectTreegridRowCheckbox(owner: Owner): PartHooks {
  const { row, hooks } = cellOf('RowCheckbox')
  const checkbox = computed<TreegridCheckboxPart>(
    () => ({ kind: 'row', row: row(), disabled: owner.disabled() }),
    { equal: sameCheckbox },
  )
  Object.assign(inject(TREEGRID_CHECKBOX), { checkbox } satisfies CheckboxContext)
  return hooks
}

export function injectTreegridSelectAllCheckbox(owner: Owner): PartHooks {
  const hooks = injectTreegridKeyed()
  const checkbox = computed<TreegridCheckboxPart>(
    () => ({ kind: 'all', disabled: owner.disabled() }),
    { equal: sameCheckbox },
  )
  Object.assign(inject(TREEGRID_CHECKBOX), { checkbox } satisfies CheckboxContext)
  return hooks
}

/** The indicator keeps its element until its exit animation ends. */
export function injectTreegridCheckboxIndicator(owner: Owner): PartHooks {
  const root = injectRoot(treegridPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const context = inject(TREEGRID_CHECKBOX, { optional: true })
  if (context === null) {
    throw new Error(
      'Base UI: TreegridCheckboxContext is missing. <Treegrid.CheckboxIndicator> must be ' +
        'placed within <Treegrid.RowCheckbox> or <Treegrid.SelectAllCheckbox>.',
    )
  }
  const key = newKey()
  const rendered = injectModel(root, (state, options) => {
    const view = state as TreegridView
    void view.revision
    const info = getTreegridCheckboxInfo(view, options as TreegridOptions, context.checkbox())
    return info.checked || info.indeterminate
  })
  const { mounted, transitionStatus } = useTransitionStatus(
    () => rendered().value,
    () => host,
  )
  return {
    root,
    props: () => ({
      key,
      checkbox: context.checkbox(),
      keepMounted: Boolean(owner.keepMounted()) || mounted(),
      transitionStatus: transitionStatus(),
    }),
  }
}

/** The Empty row is no row of the treegrid: its cells take no row state. */
export function injectTreegridEmpty(_owner?: object): PartHooks {
  const root = injectRoot(treegridPrimitive)
  injectSectionContext('Empty')
  const key = newKey()
  const row = signal<TreegridRowPart>({
    key,
    section: 'body',
    placeholder: true,
  })
  Object.assign(inject(TREEGRID_ROW), { row: row.asReadonly() } satisfies RowContext)
  return { root, props: () => ({ key }) }
}

export const injectTreegridRowToggle = (_owner?: object) => cellOf('RowToggle').hooks
