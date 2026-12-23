import type { Primitive } from '@hamur/ui-core/primitive/index'
import { getTreegridRows, treegridPrimitive, treegridTags } from '@hamur/ui-dom/treegrid-primitive'
import type { TreegridOptions, TreegridView } from '@hamur/ui-dom/treegrid-primitive'
import {
  attributesOf,
  authoredOf,
  nameOf,
  optionNames,
  partOf,
  serverInstance,
  slotPropNames,
} from './builders'
import type { WebBuilder } from './builders'
import { shown } from './lists'
import '../../src/treegrid/index'

type Props = Record<string, unknown>

const NATIVE = [
  'caption',
  'header',
  'body',
  'footer',
  'row',
  'columnHeader',
  'rowHeader',
  'cell',
  'empty',
]

const CHILDREN: Record<string, string[]> = { src: ['index.ts'] }

/** The ids the elements generate when they upgrade, which a server template has none of. */
const withoutId = (html: string) => html.replace(/ id="[^"]*"/g, '')

const getItemChildren = (item: string) => CHILDREN[item]

const options = ({
  caption: _caption,
  empty,
  checkboxes: _checkboxes,
  columns,
  expanded,
  selection,
  ...props
}: Props) => ({
  ...props,
  items: empty ? [] : ['src', 'README.md'],
  getItemChildren,
  columnCount: columns ? 2 : undefined,
  defaultExpanded: expanded ? ['src'] : undefined,
  defaultValue: selection === undefined ? undefined : props.multiple ? [selection] : selection,
})

/**
 * The Files table: a Caption (`caption`), a Header row of a Name column (with the SelectAllCheckbox
 * under `checkboxes` and `multiple`, and a SortTrigger) and a Size column, and the rows `src` and
 * `README.md` (none with `empty`), `src` holding `index.ts` once `expanded`; RowCheckboxes with
 * `checkboxes`, a `column-index` on each cell with `columns`. The table's own parts are native
 * elements with their `data-slot`, each body row naming its item with `value`.
 */
function treegrid(): WebBuilder {
  const target = treegridPrimitive as unknown as Primitive
  const tags = treegridTags as Record<string, string>
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    authored: [
      ...[...optionNames(target), ...slotPropNames(target)].filter((name) => name !== 'aria-label'),
      'value',
    ],
    native: NATIVE.map(
      (slot) => `treegrid-${slot.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`,
    ),
    rootOptions: options,
    properties: (props) => ({ [names('root')]: authoredOf(target, options(props)).properties }),
    markup(props) {
      const { caption, checkboxes, columns } = props
      const own = options(props)
      const instance = serverInstance(target, own)
      const at = shown(instance, partOf(instance, names, tags))
      const native = (
        slot: string,
        slotProps: Props,
        inner = '',
        authored: Record<string, unknown> = {},
      ) => {
        if (!instance.part(slot as never, slotProps as never).evaluate(slotProps as never).present)
          return ''
        const written = Object.entries(authored)
          .filter(([, value]) => value !== undefined)
          .map(([name, value]) => ` ${name}="${value}"`)
          .join('')
        return `<${tags[slot]} ${attributesOf(instance, slot, slotProps)}${written}>${inner}</${tags[slot]}>`
      }
      const col = (index: number) => (columns ? index : undefined)
      const cellOf = (
        slot: string,
        key: string,
        row: Props,
        index: number,
        inner = '',
        extra: Props = {},
      ) =>
        native(slot, { key, row, columnIndex: col(index), ...extra }, inner, {
          'column-index': col(index),
          ...extra,
        })
      const indicator = (checkbox: Props, key: string) => at('checkboxIndicator', { key, checkbox })
      const headerRow = { key: 'header-row', section: 'header' }
      const header = { key: 'name', column: 'name' }
      const head =
        cellOf(
          'columnHeader',
          'name',
          headerRow,
          0,
          (checkboxes && props.multiple
            ? at(
                'selectAllCheckbox',
                { key: 'all' },
                indicator({ kind: 'all', disabled: false }, 'all-indicator'),
              )
            : '') +
            at(
              'sortTrigger',
              { key: 'name-trigger', header },
              `Name${at('sortIndicator', { key: 'name-indicator', header })}`,
            ),
          { column: 'name' },
        ) + cellOf('columnHeader', 'size', headerRow, 1, 'Size')
      const rows = getTreegridRows(
        instance.state as TreegridView,
        instance.options as TreegridOptions,
      )
      const body = rows.map((tree) => {
        const value = String(tree.value)
        const row = { key: `row-${value}`, section: 'body', row: tree }
        return native(
          'row',
          row,
          cellOf(
            'rowHeader',
            `${value}-name`,
            row,
            0,
            at('rowToggle', { key: `${value}-toggle`, row }) +
              (checkboxes
                ? at(
                    'rowCheckbox',
                    { key: `${value}-checkbox`, row },
                    indicator({ kind: 'row', row, disabled: false }, `${value}-indicator`),
                  )
                : '') +
              value,
          ) + cellOf('cell', `${value}-size`, row, 1, '1 KB'),
          { value },
        )
      })
      const table =
        (caption ? native('caption', { key: 'caption' }, 'Files') : '') +
        native('header', { key: 'header' }, native('row', headerRow, head)) +
        native('body', { key: 'body' }, body.join(''))
      const label = caption ? {} : { 'aria-label': 'Files' }
      const html = `<${names('root')}${authoredOf(target, own).attributes ? ` ${authoredOf(target, own).attributes}` : ''}><table ${attributesOf(instance, 'root', label)}>${table}</table>${at('status', {})}</${names('root')}>`
      instance.destroy()
      return withoutId(html)
    },
  }
}

export const treegridBuilders = (): Record<string, WebBuilder> => ({
  treegrid: treegrid(),
})
