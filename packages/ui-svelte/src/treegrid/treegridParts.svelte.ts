import { getContext, setContext } from 'svelte'
import { createAttachmentKey } from 'svelte/attachments'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { createVirtualizerHost, getVirtualizerValueKey } from '@hamur/ui-dom'
import type { TreegridSection } from '@hamur/ui-dom/treegrid'
import { getTreegridCheckboxInfo, getTreegridRows } from '@hamur/ui-dom/treegrid-primitive'
import type {
  TreegridApi,
  TreegridCheckboxPart,
  TreegridHeaderPart,
  TreegridOptions,
  TreegridRowPart,
  TreegridView,
} from '@hamur/ui-dom/treegrid-primitive'
import { useDirection } from '../internals/direction.svelte'
import { attachRootAfterParts } from '../internals/lateRoot.svelte'
import { useExit } from '../internals/options.svelte'
import { useInstance, useSelect } from '../internals/primitive.svelte'
import { styleToText } from '../internals/render'
import { provideVirtualizerHost, useVirtualizerItem } from '../virtualizer/context.svelte'

type Props = Record<string | symbol, any>
type Hooked = { slot: () => Props; rest: () => Props }

const sectionKey = Symbol('TreegridSection')
const rowKey = Symbol('TreegridRow')
const headerKey = Symbol('TreegridColumnHeader')
const checkboxKey = Symbol('TreegridCheckbox')

interface SectionContext {
  readonly section: TreegridSection
}
interface RowContext {
  readonly row: TreegridRowPart
}
interface HeaderContext {
  readonly header: TreegridHeaderPart
}
interface CheckboxContext {
  readonly checkbox: TreegridCheckboxPart
}

const measureKey = createAttachmentKey()

const BODY: SectionContext = { section: 'body' }

/** The instance of the enclosing Data Table, or the error of a part outside a Root. */
export function requireRoot(): AnyInstance {
  const instance = useInstance('treegrid')
  if (!instance) {
    throw new Error(
      'Base UI: TreegridRootContext is missing. Treegrid parts must be placed within <Treegrid.Root>.',
    )
  }
  return instance
}

/** The Root's `direction` option: the text direction of the provider above it. */
export function useTreegridRootOptions(_uid: string) {
  const direction = useDirection()
  return () => ({ direction: direction.value })
}

/** The visible rows, in order: what the Body renders and a Virtualizer windows. */
export function useTreegridRows(instance: AnyInstance) {
  const revision = useSelect(instance, (state: TreegridView) => state.revision)
  const expanded = useSelect(instance, (state: TreegridView) => state.expanded)
  const rows = $derived.by(() => {
    void [revision.value, expanded.value]
    return getTreegridRows(
      instance.state as unknown as TreegridView,
      instance.options as unknown as TreegridOptions,
    )
  })
  return {
    get value() {
      return rows
    },
  }
}

/**
 * The Root shares its Virtualizer registry with a `Virtualizer` among its children, attaches
 * after the rows and cells it holds, and syncs the controller after every commit of what it
 * reads: the props, the registered parts and the sort.
 */
export function useTreegridRoot(
  instance: AnyInstance,
  _uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  const api = instance.api as unknown as TreegridApi
  const revision = useSelect(instance, (state: TreegridView) => state.revision)
  const expanded = useSelect(instance, (state: TreegridView) => state.expanded)
  const sort = useSelect(instance, (state: TreegridView) => state.sort)
  const value = useSelect(instance, (state: TreegridView) => state.value)
  const rows = useTreegridRows(instance)
  const state = $derived({
    collection: rows.value,
    groups: null,
    activeItem: null,
    columns: null,
  })
  provideVirtualizerHost(
    createVirtualizerHost({
      componentName: 'Treegrid',
      itemAria: 'none',
      layout: 'table',
      registry: api.virtualizer,
      getItemKey: (row: { value: unknown }, index: number) =>
        getVirtualizerValueKey(row.value, index),
    }),
    () => state,
  )
  setContext<SectionContext | undefined>(sectionKey, undefined)
  setContext<RowContext | undefined>(rowKey, undefined)
  setContext<HeaderContext | undefined>(headerKey, undefined)
  setContext<CheckboxContext | undefined>(checkboxKey, undefined)
  attachRootAfterParts(instance)
  if (instance.host.env !== 'server') {
    $effect(() => {
      void [revision.value, expanded.value, sort.value, value.value, options()]
      void [restProps()['aria-label'], restProps()['aria-labelledby']]
      api.sync()
    })
  }
  return restProps
}

/** A part with a key of its own, which may be rendered any number of times. */
export function useTreegridKeyed(slotProps: () => Props, rest: () => Props, uid: string): Hooked {
  requireRoot()
  return { slot: () => ({ ...slotProps(), key: uid }), rest }
}

/** A section gives its Rows the section they are in. */
function useSection(
  section: TreegridSection,
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
) {
  requireRoot()
  setContext<SectionContext>(sectionKey, { section })
  return { slot: () => ({ ...slotProps(), key: uid }), rest }
}

export const useTreegridHeader = (slotProps: () => Props, rest: () => Props, uid: string) =>
  useSection('header', slotProps, rest, uid)

export const useTreegridBody = (slotProps: () => Props, rest: () => Props, uid: string) =>
  useSection('body', slotProps, rest, uid)

export const useTreegridFooter = (slotProps: () => Props, rest: () => Props, uid: string) =>
  useSection('footer', slotProps, rest, uid)

/** `inBody`: a Row a Virtualizer renders in the Body's place, which is a body row. */
function useSectionContext(part: string, inBody = false): SectionContext {
  const context = getContext<SectionContext | undefined>(sectionKey)
  if (context === undefined) {
    if (inBody) return BODY
    throw new Error(
      `Base UI: TreegridSectionContext is missing. <Treegrid.${part}> must be placed within ` +
        '<Treegrid.Header>, <Treegrid.Body> or <Treegrid.Footer>.',
    )
  }
  return context
}

function useRowContext(part: string): RowContext {
  const context = getContext<RowContext | undefined>(rowKey)
  if (context === undefined) {
    throw new Error(
      `Base UI: TreegridRowContext is missing. <Treegrid.${part}> must be placed within ` +
        '<Treegrid.Row>.',
    )
  }
  return context
}

/** The Virtualizer row's style comes first, the author's after it. */
function mergeStyle(virtual: Props | undefined, own: Props): Props {
  if (!virtual) return own
  const { style: virtualStyle, ...others } = virtual
  const authored = own.style
  const style =
    virtualStyle && authored
      ? (state: unknown) =>
          [virtualStyle, styleToText(typeof authored === 'function' ? authored(state) : authored)]
            .filter(Boolean)
            .join(';')
      : (authored ?? virtualStyle)
  return { ...others, ...own, style }
}

/**
 * A Row gives the parts inside it its row (its key, section, own props and, in a Virtualizer's
 * row, the rendered columns) and spreads its Virtualizer row's props.
 */
export function useTreegridRow(slotProps: () => Props, rest: () => Props, uid: string): Hooked {
  requireRoot()
  const outer = getContext<SectionContext | undefined>(sectionKey)?.section
  const virtual = useVirtualizerItem(() => outer !== 'header' && outer !== 'footer')
  const { section } = useSectionContext('Row', virtual != null)
  const index = $derived(slotProps().index ?? virtual?.current.index)
  const row = $derived<TreegridRowPart>({
    key: uid,
    section,
    row: slotProps().row,
    index,
    columnStart: virtual?.current.props.columnStart,
    columnEnd: virtual?.current.props.columnEnd,
  })
  setContext<RowContext>(rowKey, {
    get row() {
      return row
    },
  })
  // The measuring ref is read when the element binds: the channel's own changes with each render.
  const measure = (node: Element) => {
    const ref = virtual?.current.elementProps.ref as ((element: Element | null) => void) | undefined
    ref?.(node)
    return () => ref?.(null)
  }
  return {
    slot: () => ({ ...slotProps(), key: uid, section, index }),
    rest: () => {
      const { ref: _, style, ...others } = (virtual?.current.elementProps ?? {}) as Props
      return mergeStyle(
        virtual
          ? { ...others, style: styleToText(style) || undefined, [measureKey]: measure }
          : undefined,
        rest(),
      )
    },
  }
}

/** A cell part reads its Row; the Empty row's own row has no state. */
export function useTreegridCell(slotProps: () => Props, rest: () => Props, uid: string): Hooked {
  requireRoot()
  const context = useRowContext('Cell')
  return { slot: () => ({ ...slotProps(), key: uid, row: context.row }), rest }
}

export function useTreegridRowToggle(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  requireRoot()
  const context = useRowContext('RowToggle')
  return { slot: () => ({ ...slotProps(), key: uid, row: context.row }), rest }
}

export function useTreegridRowHeader(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  requireRoot()
  const context = useRowContext('RowHeader')
  return { slot: () => ({ ...slotProps(), key: uid, row: context.row }), rest }
}

/** A ColumnHeader gives its SortTrigger and SortIndicator its key and column. */
export function useTreegridColumnHeader(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  requireRoot()
  const context = useRowContext('ColumnHeader')
  const header = $derived<TreegridHeaderPart>({ key: uid, column: slotProps().column })
  setContext<HeaderContext>(headerKey, {
    get header() {
      return header
    },
  })
  return { slot: () => ({ ...slotProps(), key: uid, row: context.row }), rest }
}

function useHeaderContext(part: string): HeaderContext {
  const context = getContext<HeaderContext | undefined>(headerKey)
  if (context === undefined) {
    throw new Error(
      `Base UI: TreegridColumnHeaderContext is missing. <Treegrid.${part}> must be placed ` +
        'within <Treegrid.ColumnHeader>.',
    )
  }
  return context
}

export function useTreegridSortTrigger(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  requireRoot()
  const context = useHeaderContext('SortTrigger')
  return { slot: () => ({ ...slotProps(), key: uid, header: context.header }), rest }
}

export function useTreegridSortIndicator(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  requireRoot()
  const context = useHeaderContext('SortIndicator')
  return { slot: () => ({ ...slotProps(), key: uid, header: context.header }), rest }
}

/** The Empty row is no row of the table: the cells inside it take no row state. */
export function useTreegridEmpty(slotProps: () => Props, rest: () => Props, uid: string): Hooked {
  requireRoot()
  useSectionContext('Empty')
  const row: TreegridRowPart = {
    key: uid,
    section: 'body',
    placeholder: true,
  }
  setContext<RowContext>(rowKey, { row })
  return { slot: () => ({ ...slotProps(), key: uid }), rest }
}

export function useTreegridRowCheckbox(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  requireRoot()
  const context = useRowContext('RowCheckbox')
  const checkbox = $derived<TreegridCheckboxPart>({
    kind: 'row',
    row: context.row,
    disabled: slotProps().disabled ?? false,
  })
  setContext<CheckboxContext>(checkboxKey, {
    get checkbox() {
      return checkbox
    },
  })
  return {
    slot: () => ({ ...slotProps(), key: uid, row: context.row, id: rest().id }),
    rest,
  }
}

export function useTreegridSelectAllCheckbox(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  requireRoot()
  const checkbox = $derived<TreegridCheckboxPart>({
    kind: 'all',
    disabled: slotProps().disabled ?? false,
  })
  setContext<CheckboxContext>(checkboxKey, {
    get checkbox() {
      return checkbox
    },
  })
  return { slot: () => ({ ...slotProps(), key: uid }), rest }
}

/** The indicator stays mounted through its exit while its checkbox stops being checked or mixed. */
export function useTreegridCheckboxIndicator(
  slotProps: () => Props,
  rest: () => Props,
  uid: string,
): Hooked {
  const instance = requireRoot()
  const context = getContext<CheckboxContext | undefined>(checkboxKey)
  if (context === undefined) {
    throw new Error(
      'Base UI: TreegridCheckboxContext is missing. <Treegrid.CheckboxIndicator> must be ' +
        'placed within <Treegrid.RowCheckbox> or <Treegrid.SelectAllCheckbox>.',
    )
  }
  const rendered = useSelect(instance, (state: TreegridView, options: TreegridOptions) => {
    const info = getTreegridCheckboxInfo(state, options, context.checkbox)
    return info.checked || info.indeterminate
  })
  return useExit(
    () => rendered.value,
    () => ({ ...slotProps(), key: uid, checkbox: context.checkbox }),
    rest,
  )
}
