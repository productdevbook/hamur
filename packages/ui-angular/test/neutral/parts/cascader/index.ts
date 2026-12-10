import { createElement } from '@hamur/ui-behavior-tests/neutral'
import {
  CascaderArrow,
  CascaderBackdrop,
  CascaderClear,
  CascaderColumn,
  CascaderColumns,
  CascaderEmpty,
  CascaderIcon,
  CascaderInput,
  CascaderItem,
  CascaderItemIcon,
  CascaderItemIndicator,
  CascaderItemText,
  CascaderLabel,
  CascaderPopup,
  CascaderPositioner,
  CascaderRoot,
  CascaderStatus,
  CascaderTrigger,
  CascaderValue,
  CascaderPortal,
} from '../../../../src/cascader'
import { converter, currentHostInjector } from '../../adapter'
import type { HostDef, PartDef } from '../../renderer'
import { useBound } from '../../boundHook'
import { popoverBasedPortal } from '../popover/based'

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

const COLUMNS = part(CascaderColumns, 'div')
const COLUMN = part(CascaderColumn, 'div')

/** The template's `@for (column of columns.columns(); track column.level)`: read once the Root's inputs are bound. */
function ColumnsHost(props: { render: (column: any) => unknown }) {
  const injector = currentHostInjector()
  const columns = useBound(() => injector.get(CascaderColumns).columns(), injector) ?? []
  return columns.map((column) => props.render(column))
}

/** `Columns` with a function child renders it for each column of the open path. */
const Columns: HostDef = {
  kind: 'host',
  fn(props: Record<string, unknown>) {
    const { children, ...rest } = props
    const kids =
      typeof children === 'function'
        ? [createElement(ColumnsHost, { render: children })]
        : [children ?? []].flat()
    return converter.build(COLUMNS, rest, kids, null)
  },
}

/** `Column` with a function child renders it for each item, as the template's `@for (item of column.items)` does. */
const Column: HostDef = {
  kind: 'host',
  fn(props: Record<string, any>) {
    const { children, ...rest } = props
    const kids =
      typeof children === 'function'
        ? props.column.items.map((item: unknown, index: number) => children(item, index))
        : [children ?? []].flat()
    return converter.build(COLUMN, rest, kids, null)
  },
}

export const Cascader = {
  Root: {
    ...part(CascaderRoot, 'div', {
      onValueChange: ['valueChange', (event) => [event.value, event.details]],
      onOpenChange: ['openChange', (event) => [event.open, event.details]],
      onOpenChangeComplete: ['openChangeComplete', (open) => [open]],
      onInputValueChange: ['inputValueChange', (event) => [event.value, event.details]],
      onLoadChildrenError: ['loadChildrenError', (event) => [event.item, event.error]],
      onHighlightChange: ['highlightChange', (value) => [value]],
    }),
    noElement: true,
  } satisfies PartDef,
  Label: part(CascaderLabel, 'div'),
  Trigger: part(CascaderTrigger, 'button'),
  Value: part(CascaderValue, 'span'),
  Icon: part(CascaderIcon, 'span'),
  Clear: part(CascaderClear, 'button'),
  Portal: popoverBasedPortal(CascaderPortal, 'hamurCascaderPortal', 'Cascader'),
  Backdrop: part(CascaderBackdrop, 'div'),
  Positioner: part(CascaderPositioner, 'div'),
  Popup: part(CascaderPopup, 'div'),
  Arrow: part(CascaderArrow, 'div'),
  Input: part(CascaderInput, 'input'),
  Columns,
  Column,
  Item: part(CascaderItem, 'div'),
  ItemText: part(CascaderItemText, 'span'),
  ItemIndicator: part(CascaderItemIndicator, 'span'),
  ItemIcon: part(CascaderItemIcon, 'span'),
  Empty: part(CascaderEmpty, 'div'),
  Status: part(CascaderStatus, 'div'),
}
