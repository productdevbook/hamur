import { createUniqueId, merge } from 'solid-js'
import type { Accessor } from 'solid-js'
import { treegridPrimitive } from '@hamur/ui-dom/treegrid-primitive'
import type {
  TreegridCheckboxPart,
  TreegridHeaderPart,
  TreegridRowPart,
} from '@hamur/ui-dom/treegrid-primitive'
import type { TreegridSection } from '@hamur/ui-dom/treegrid'
import type { JSX } from '@solidjs/web'
import { createPartContext } from '../internals/context'
import { useSettled } from '../internals/hydration'
import { usePart, useRootInstance } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'

/** The instance of the enclosing Treegrid.Root. */
export const useTreegridInstance = () => useRootInstance(treegridPrimitive, 'Treegrid')

export interface TreegridSectionContext {
  readonly section: TreegridSection
}

const section = createPartContext<TreegridSectionContext>('')

export const TreegridSectionContextProvider = section.Context

export const useOptionalTreegridSectionContext = section.useOptional

const BODY: TreegridSectionContext = { section: 'body' }

export function useTreegridSectionContext(part: string, inBody = false) {
  const context = section.useOptional()
  if (context === null) {
    if (inBody) {
      return BODY
    }
    throw new Error(
      `Base UI: TreegridSectionContext is missing. <Treegrid.${part}> must be placed within ` +
        '<Treegrid.Header>, <Treegrid.Body> or <Treegrid.Footer>.',
    )
  }
  return context
}

const row = createPartContext<Accessor<TreegridRowPart>>('')

export const TreegridRowContextProvider = row.Context

export function useTreegridRowContext(part: string) {
  const context = row.useOptional()
  if (context === null) {
    throw new Error(
      `Base UI: TreegridRowContext is missing. <Treegrid.${part}> must be placed within ` +
        '<Treegrid.Row>.',
    )
  }
  return context
}

const columnHeader = createPartContext<Accessor<TreegridHeaderPart>>('')

export const TreegridColumnHeaderContextProvider = columnHeader.Context

export function useTreegridColumnHeaderContext(part: string) {
  const context = columnHeader.useOptional()
  if (context === null) {
    throw new Error(
      `Base UI: TreegridColumnHeaderContext is missing. <Treegrid.${part}> must be placed ` +
        'within <Treegrid.ColumnHeader>.',
    )
  }
  return context
}

const checkbox = createPartContext<Accessor<TreegridCheckboxPart>>(
  'Base UI: TreegridCheckboxContext is missing. <Treegrid.CheckboxIndicator> must be ' +
    'placed within <Treegrid.RowCheckbox> or <Treegrid.SelectAllCheckbox>.',
)

export const TreegridCheckboxContextProvider = checkbox.Context
export const useTreegridCheckboxContext = checkbox.use

/** A part with a key of its own, which may be rendered any number of times. */
export function useTreegridKeyedPart(slot: string, props: object, tag: string) {
  return usePart(
    useTreegridInstance(),
    slot,
    merge(props, { key: createUniqueId() }) as UsePartProps,
    tag,
  )
}

/** A cell part: placed in a Row (or the Empty row), whose `row` it reads. */
export function useTreegridCellPart(
  slot: string,
  part: string,
  props: object,
  tag: string,
  key = createUniqueId(),
  own?: Accessor<TreegridRowPart>,
) {
  const instance = useTreegridInstance()
  const current = own ?? useTreegridRowContext(part)
  const content = usePart(
    instance,
    slot,
    merge(props, {
      key,
      get row() {
        return current()
      },
    }) as UsePartProps,
    tag,
  )
  if (slot !== 'cell' && slot !== 'rowHeader') {
    return content
  }
  const settled = useSettled()
  let anchor: Text | undefined
  const windowedAnchor = () =>
    settled() && current().columnStart != null
      ? (anchor ??= document.createTextNode(''))
      : undefined
  return [content, windowedAnchor] as unknown as JSX.Element
}
