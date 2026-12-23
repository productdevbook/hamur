import type { Primitive } from '@hamur/ui-core/primitive/index'
import { gridListPrimitive, gridListTags } from '@hamur/ui-dom/grid-list'
import { infiniteScrollPrimitive, infiniteScrollTags } from '@hamur/ui-dom/infinite-scroll'
import { getVirtualizerHeaderProps } from '@hamur/ui-dom'
import type { VirtualizerRow } from '@hamur/ui-dom'
import {
  getVirtualizerPartView,
  virtualizerPrimitive,
  virtualizerTags,
} from '@hamur/ui-dom/virtualizer'
import type { VirtualizerOptions, VirtualizerView } from '@hamur/ui-dom/virtualizer'
import {
  getSortableListInstructions,
  sortableListPrimitive,
  sortableListTags,
} from '@hamur/ui-dom/sortable-list'
import type { SortableListOptions } from '@hamur/ui-dom/sortable-list'
import {
  transferListListPrimitive,
  transferListListTags,
  transferListPrimitive,
  transferListShownOf,
  transferListTags,
} from '@hamur/ui-dom/transfer-list-primitive'
import type {
  TransferListListFlags,
  TransferListListView,
} from '@hamur/ui-dom/transfer-list-primitive'
import {
  attributesOf,
  authoredOf,
  element,
  nameOf,
  optionNames,
  partOf,
  serverInstance,
  slotPropNames,
} from './builders'
import type { WebBuilder } from './builders'
import { shown } from './lists'
import { dataTablePrimitive, dataTableTags } from '@hamur/ui-dom/data-table-primitive'
import '../../src/data-table/index'
import '../../src/grid-list/index'
import '../../src/infinite-scroll/index'
import '../../src/sortable-list/index'
import '../../src/transfer-list/index'
import '../../src/virtualizer/index'

type Props = Record<string, unknown>

/** The authored attributes but `aria-label`, which the five write on the part too. */
const authoredNames = (target: Primitive) =>
  [...optionNames(target), ...slotPropNames(target)].filter((name) => name !== 'aria-label')

/** The ids the elements generate when they upgrade, which a server template has none of. */
const withoutId = (html: string) => html.replace(/ id="[^"]*"/g, '')

/** A `multiple` list takes the mode's value in an array. */
const listOf = (multiple: unknown, entry: unknown) =>
  multiple && entry != null && !Array.isArray(entry) ? [entry] : entry

/** Rows `a`, `b` and `c` (none with `empty`), in a Group with `grouped`, then Empty and the status region after the Root. */
function gridList(): WebBuilder {
  const target = gridListPrimitive as unknown as Primitive
  const tags = gridListTags as Record<string, string>
  const names = nameOf(target.name)
  const rows = (empty: unknown) => (empty ? [] : ['a', 'b', 'c'])
  const options = ({ value, defaultValue, multiple, ...props }: Props) => ({
    'aria-label': 'Files',
    ...props,
    multiple,
    value: listOf(multiple, value),
    defaultValue: listOf(multiple, defaultValue),
  })
  return {
    tags,
    nameOf: names,
    authored: authoredNames(target),
    rootOptions: options,
    properties: ({ grouped, empty, itemDisabled: _, ...props }) => ({
      [names('root')]: authoredOf(target, options(props)).properties,
      ...Object.fromEntries(
        rows(empty).map((value, index) => [
          `${grouped ? `${names('group')} ` : ''}${names('item')}:nth-of-type(${index + 1})`,
          { value },
        ]),
      ),
    }),
    markup({ grouped, empty, itemDisabled, ...props }) {
      const own = options(props)
      const instance = serverInstance(target, own)
      const at = shown(instance, partOf(instance, names, tags))
      const items = rows(empty).map((value, index) => {
        const disabled = Boolean(itemDisabled) && index === 0
        const row = { key: `row-${value}`, value, disabled, selectable: true }
        const inRow = (part: string) => ({ key: `${part}-${value}`, row })
        return at(
          'item',
          { key: row.key, value, disabled: disabled || undefined },
          at(
            'itemContent',
            inRow('content'),
            at('itemHandle', inRow('handle')) +
              at('itemIndicator', inRow('indicator'), '✓') +
              at('itemText', inRow('text'), value) +
              at('itemDescription', inRow('description'), `${value} file`) +
              '<button type="button">Open</button>',
          ),
        )
      })
      const list = grouped
        ? at(
            'group',
            { key: 'group' },
            at('groupLabel', { key: 'label', group: 'group' }, 'Recent') + items.join(''),
          )
        : items.join('')
      const html =
        element(
          names('root'),
          tags.root,
          attributesOf(instance, 'root', { 'aria-label': 'Files' }),
          list + at('empty', {}, 'No files'),
          authoredOf(target, own).attributes,
        ) + at('status', {})
      instance.destroy()
      return withoutId(html)
    },
  }
}

/** A Sentinel on each side, with its Trigger, Loading, Error and End, around a Feed of three Articles (none without `articles`). */
function infiniteScroll(): WebBuilder {
  const target = infiniteScrollPrimitive as unknown as Primitive
  const tags = infiniteScrollTags as Record<string, string>
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    authored: authoredNames(target),
    properties: ({ articles: _, ...props }) => ({
      [names('root')]: authoredOf(target, props).properties,
    }),
    markup({ articles, ...props }) {
      const instance = serverInstance(target, props)
      const at = shown(instance, partOf(instance, names, tags))
      const side = (name: string) =>
        at(
          'sentinel',
          { key: `sentinel-${name}`, side: name },
          at('trigger', { key: `trigger-${name}`, side: name }, 'Load more') +
            at('loading', { key: `loading-${name}`, side: name }, 'Loading') +
            at('error', { key: `error-${name}`, side: name }, 'Failed') +
            at('end', { key: `end-${name}`, side: name }, 'The end'),
        )
      const article = (label: string, index?: number) =>
        at('article', { key: label, index }, label).replace(
          `<${names('article')} `,
          `<${names('article')} aria-label="${label}" `,
        )
      const feed = articles ? article('One') + article('Two') + article('Three', 2) : ''
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root'),
        side('start') +
          at('feed', {}, feed).replace(
            `<${names('feed')} `,
            `<${names('feed')} aria-label="Posts" `,
          ) +
          side('end') +
          at('status', {}),
        authoredOf(target, props).attributes,
      )
      instance.destroy()
      return html
    },
  }
}

/** A List of one Item per entry of the value, each with a Handle and both MoveButtons, then the instructions and the status region. */
function sortableList(): WebBuilder {
  const target = sortableListPrimitive as unknown as Primitive
  const tags = sortableListTags as Record<string, string>
  const names = nameOf(target.name)
  const options = ({ field, ...props }: Props) =>
    field ? props : { 'aria-label': 'Fruits', ...props }
  const entries = (props: Props) => (props.value ?? props.defaultValue ?? []) as string[]
  return {
    tags,
    nameOf: names,
    authored: authoredNames(target),
    properties: ({ itemDisabled: _, ...props }) => ({
      [names('root')]: authoredOf(target, options(props)).properties,
      ...Object.fromEntries(
        entries(props).map((value, index) => [
          `${names('item')}:nth-of-type(${index + 1})`,
          { value },
        ]),
      ),
    }),
    markup({ itemDisabled, ...props }) {
      const own = options(props)
      const instance = serverInstance(target, own)
      const at = shown(instance, partOf(instance, names, tags))
      const items = entries(props).map((value, index) => {
        const disabled = Boolean(itemDisabled) && index === 0
        const inItem = { item: value, inItem: true, itemDisabled: disabled }
        return at(
          'item',
          { key: value, value, disabled: disabled || undefined },
          at('handle', { key: `handle-${value}`, ...inItem }) +
            value +
            at('moveButton', { key: `up-${value}`, to: 'previous', ...inItem }, 'Up') +
            at('moveButton', { key: `down-${value}`, to: 'next', ...inItem }, 'Down'),
        )
      })
      const instructions = getSortableListInstructions(instance.options as SortableListOptions)
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root', { 'aria-label': own['aria-label'] }),
        at('list', {}, items.join('')) +
          at('instructions', {}, instructions || '') +
          at('status', {}),
        [
          authoredOf(target, own).attributes,
          own['aria-label'] && `aria-label="${own['aria-label']}"`,
        ]
          .filter(Boolean)
          .join(' '),
      )
      instance.destroy()
      return withoutId(html)
    },
  }
}

const EXTRAS = ['Leather seats', 'Front seats heated', 'Sunroof', 'Roof rack']

/**
 * A Source and a Target, each with its Label, a Filter (`filters`), the List of the items its side
 * shows (each with its ItemText and ItemIndicator, as the List's `<template>` draws them, their
 * `value` the item) and Empty, and the move Actions between them.
 */
function transferList(): WebBuilder {
  const target = transferListPrimitive as unknown as Primitive
  const list = transferListListPrimitive as unknown as Primitive
  const tags: Record<string, string> = {
    ...(transferListTags as Record<string, string>),
    list: transferListListTags.root,
    item: transferListListTags.item,
    itemText: transferListListTags.itemText,
    itemIndicator: transferListListTags.itemIndicator,
  }
  const names = nameOf(target.name)
  const options = ({ field, filters: _, selection: __, ...props }: Props) => ({
    ...(field ? {} : { 'aria-label': 'Extras' }),
    ...props,
    items: EXTRAS,
  })
  return {
    tags,
    nameOf: names,
    authored: [...authoredNames(target), ...authoredNames(list), 'value'],
    transparent: ['template'],
    properties: (props) => ({
      [names('root')]: authoredOf(target, options(props)).properties,
      ...(props.selection
        ? { [`${names('source')} ${names('list')}`]: { defaultSelection: props.selection } }
        : {}),
    }),
    markup(props) {
      const own = options(props)
      const root = serverInstance(target, own)
      const at = shown(root, partOf(root, names, tags))
      const side = (which: 'source' | 'target') => {
        const flags = {
          root,
          side: which,
          listId: `${which}-list`,
          emptyId: `${which}-empty`,
          defaultSelection: which === 'source' ? props.selection : undefined,
        }
        const instance = serverInstance(list, flags)
        const listName = (slot: string) => names(slot === 'root' ? 'list' : slot)
        const inList = shown(instance, partOf(instance, listName, tags))
        // As the five render them, the side and its Label before the Filter's query, its List after.
        const sideAttrs = attributesOf(root, which, { key: which })
        const label = at(
          'label',
          { key: `${which}-label`, side: which },
          which === 'source' ? 'Available' : 'Chosen',
        )
        const filter = props.filters
          ? at(
              'filter',
              {
                key: `${which}-filter`,
                side: which,
                listId: flags.listId,
                defaultValue: which === 'source' ? 'seat' : undefined,
              },
              '',
              ` aria-label="${which === 'source' ? 'Filter available' : 'Filter chosen'}"`,
            )
          : ''
        const listAttrs = attributesOf(instance, 'root', {})
        const items = transferListShownOf(
          instance.state as TransferListListView,
          instance.options as TransferListListFlags,
        ).map((value) =>
          inList(
            'item',
            { key: value, value },
            inList('itemText', {}, String(value)) + inList('itemIndicator', { value }, '✓'),
          ).replace(`<${names('item')} `, `<${names('item')} value="${String(value)}" `),
        )
        const html = element(
          names(which),
          tags[which],
          sideAttrs,
          label +
            filter +
            element(
              listName('root'),
              tags.list,
              listAttrs,
              `<template></template>${items.join('')}`,
            ) +
            at(
              'empty',
              { key: `${which}-empty`, side: which, emptyId: flags.emptyId },
              which === 'source' ? 'None available' : 'None chosen',
            ),
        )
        instance.destroy()
        return html
      }
      const action = (name: string, text = '') => at('action', { key: name, action: name }, text)
      const html = element(
        names('root'),
        tags.root,
        attributesOf(root, 'root'),
        side('source') +
          action('moveToTarget', 'Add') +
          action('moveAllToTarget') +
          action('moveToSource', 'Remove') +
          action('moveAllToSource') +
          (props.reorderable ? action('moveUp', 'Up') + action('moveDown') : '') +
          side('target') +
          at('status', {}),
        [
          authoredOf(target, own).attributes,
          own['aria-label'] && `aria-label="${own['aria-label']}"`,
        ]
          .filter(Boolean)
          .join(' '),
      )
      root.destroy()
      return withoutId(html)
    },
  }
}

const kebabStyle = (name: string) =>
  name.startsWith('--') ? name : name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)

/** An item's or a header's props as the five write them on a `<div>`. */
function divAttributes(props: Record<string, unknown>) {
  return Object.entries(props)
    .flatMap(([name, value]) => {
      if (name === 'ref' || name === 'columnStart' || name === 'columnEnd') return []
      if (value === undefined || value === null || value === false) return []
      if (name === 'style') {
        const style = Object.entries(value as Record<string, unknown>)
          .map(
            ([key, raw]) =>
              `${kebabStyle(key)}:${typeof raw === 'number' && raw !== 0 && !key.startsWith('--') ? `${raw}px` : String(raw)}`,
          )
          .join(';')
        return style ? [`style="${style}"`] : []
      }
      if (value === true) return [name.startsWith('aria-') ? `${name}="true"` : name]
      return [`${name}="${String(value)}"`]
    })
    .join(' ')
}

const VIRTUAL_ITEMS = Array.from({ length: 40 }, (_, index) => `Item ${index}`)

/**
 * The rows the controller renders on the server, each item a copy of the `<template>` its
 * `renderItem` fills; `grouped` makes four groups of ten with a header each (`renderGroupHeader`),
 * `trailing` the content after the last row. The table layout's Root is the
 * `<tbody data-slot="virtualizer">` of a table inside the element, each item a `<tr>`.
 */
function virtualizer(): WebBuilder {
  const target = virtualizerPrimitive as unknown as Primitive
  const tags = virtualizerTags as Record<string, string>
  const names = nameOf(target.name)
  const itemsOf = (grouped: unknown) =>
    grouped
      ? [0, 1, 2, 3].map((group) => ({ items: VIRTUAL_ITEMS.slice(group * 10, group * 10 + 10) }))
      : VIRTUAL_ITEMS
  const options = ({ grouped, trailing: _, ...props }: Props) => ({
    ...props,
    items: itemsOf(grouped),
    columns: props.layout === 'grid' ? 3 : undefined,
  })
  return {
    tags,
    nameOf: names,
    authored: authoredNames(target),
    transparent: (props) => (props.layout === 'table' ? ['template', names('root')] : ['template']),
    properties: (props) => ({
      [names('root')]: {
        ...authoredOf(target, options(props)).properties,
        renderItem: (element: HTMLElement, item: string) => {
          ;(element.querySelector('td') ?? element).textContent = item
        },
        ...(props.grouped
          ? {
              renderGroupHeader: (element: HTMLElement, _: unknown, index: number) => {
                element.textContent = `Group ${index}`
              },
            }
          : {}),
      },
    }),
    markup(props) {
      const own = options(props)
      const instance = serverInstance(target, own)
      const at = partOf(instance, names, tags)
      const state = instance.state as VirtualizerView
      const flags = instance.options as VirtualizerOptions
      const { controller, snapshot, collection, groups } = getVirtualizerPartView(state, flags)
      const table = props.layout === 'table'
      const item = (index: number, row: VirtualizerRow) => {
        const attributes = divAttributes(
          controller.getItemChannel(index, row.retained).props as never,
        )
        return table
          ? `<tr ${attributes}><td>${String(collection[index])}</td></tr>`
          : `<div ${attributes}>${String(collection[index])}</div>`
      }
      const row = (entry: VirtualizerRow) =>
        entry.items.some((index) => index >= collection.length)
          ? ''
          : table
            ? item(entry.items[0], entry)
            : at(
                'row',
                { key: entry.key, row: entry },
                entry.items.map((index) => item(index, entry)).join(''),
              )
      const content = snapshot.sections
        .map((section) => {
          const rows = section.rows.map(row).join('')
          if (section.group === -1 || !groups) return rows
          const headerId = `group-${section.group}`
          const header = `<div ${divAttributes(
            getVirtualizerHeaderProps({
              id: headerId,
              hidden: section.header === 'hidden',
              ref: undefined,
            }),
          )}>Group ${section.group}</div>`
          return at('group', { key: section.key, labelledBy: headerId }, header + rows)
        })
        .join('')
      const trailing =
        props.trailing && snapshot.showTrailing
          ? table
            ? '<tr><td>More</td></tr>'
            : at('trailing', {}, '<div>More</div>')
          : ''
      const spacer = attributesOf(instance, 'spacer', {})
      const windowAttrs = attributesOf(instance, 'window', {})
      const body =
        (/ style=/.test(` ${spacer}`) ? element(names('spacer'), tags.spacer, spacer) : '') +
        (/ style=/.test(` ${windowAttrs}`)
          ? element(names('window'), tags.window, windowAttrs, content + trailing)
          : content + trailing)
      const templates =
        (table ? '<template><tr><td></td></tr></template>' : '<template><div></div></template>') +
        (props.grouped ? '<template data-group-header><div></div></template>' : '') +
        (props.trailing
          ? table
            ? '<template data-trailing><tr><td>More</td></tr></template>'
            : '<template data-trailing><div>More</div></template>'
          : '')
      if (table) {
        const padding = (key: string) =>
          snapshot.enabled
            ? `<tbody><tr ${attributesOf(instance, 'padding', { key })}></tr></tbody>`
            : ''
        const html = `<${names('root')} ${authoredOf(target, own).attributes}><table>${padding('before')}<tbody ${attributesOf(instance, 'root')}>${content + trailing}</tbody>${padding('after')}</table>${templates}</${names('root')}>`
        instance.destroy()
        return withoutId(html)
      }
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root'),
        templates + body,
        authoredOf(target, own).attributes,
      )
      instance.destroy()
      return withoutId(html)
    },
  }
}

const TABLE_NATIVE = [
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

/**
 * The Products table: a Caption (`caption`), a Header row of three ColumnHeaders, the second and
 * third with a SortTrigger, rows `a` and `b` (none with `empty`), the Empty row and a Footer row;
 * RowCheckboxes and a SelectAllCheckbox with `checkboxes`, a `column-index` on each cell with
 * `columns`. The table's own parts are native elements with their `data-slot`.
 */
function dataTable(): WebBuilder {
  const target = dataTablePrimitive as unknown as Primitive
  const tags = dataTableTags as Record<string, string>
  const names = nameOf(target.name)
  const options = ({ caption: _, empty: __, checkboxes, columns, selection, ...props }: Props) => ({
    ...props,
    multiple: props.multiple,
    selectOnPress: Boolean(props.selectable && !checkboxes),
    columnCount: columns ? 3 : undefined,
    defaultValue: selection === undefined ? undefined : props.multiple ? [selection] : selection,
  })
  return {
    tags,
    nameOf: names,
    // A Row's `value` is a value-kind option the author writes as an attribute.
    authored: [...authoredNames(target), 'value'],
    native: TABLE_NATIVE.map(
      (slot) => `data-table-${slot.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`,
    ),
    rootOptions: options,
    properties: (props) => ({ [names('root')]: authoredOf(target, options(props)).properties }),
    markup(props) {
      const { caption, empty, checkboxes, columns } = props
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
          ...Object.fromEntries(Object.entries(extra).map(([name, value]) => [name, value])),
        })
      const indicator = (checkbox: Props, key: string) => at('checkboxIndicator', { key, checkbox })
      const sortable = (key: string, column: string, text: string) => {
        const header = { key, column }
        return at(
          'sortTrigger',
          { key: `${key}-trigger`, header },
          text + at('sortIndicator', { key: `${key}-indicator`, header }),
        )
      }
      const headerRow = {
        key: 'header-row',
        section: 'header',
        value: undefined,
        disabled: false,
        selectable: true,
        index: undefined,
      }
      const head =
        cellOf(
          'columnHeader',
          'select',
          headerRow,
          0,
          checkboxes && own.multiple
            ? at(
                'selectAllCheckbox',
                { key: 'all' },
                indicator({ kind: 'all', disabled: false }, 'all-indicator'),
              )
            : '',
        ) +
        cellOf('columnHeader', 'name', headerRow, 1, sortable('name', 'name', 'Name'), {
          column: 'name',
        }) +
        cellOf('columnHeader', 'price', headerRow, 2, sortable('price', 'price', 'Cost'), {
          column: 'price',
          label: 'Price',
        })
      const rows = (empty ? [] : ['a', 'b']).map((value) => {
        const label = value === 'b' ? 'Beta' : undefined
        const row = {
          key: `row-${value}`,
          section: 'body',
          value,
          disabled: false,
          selectable: true,
          index: undefined,
        }
        return native(
          'row',
          { ...row, label },
          cellOf(
            'cell',
            `${value}-check`,
            row,
            0,
            checkboxes
              ? at(
                  'rowCheckbox',
                  { key: `${value}-checkbox`, row },
                  indicator({ kind: 'row', row, disabled: false }, `${value}-indicator`),
                )
              : '',
          ) +
            cellOf('rowHeader', `${value}-name`, row, 1, value) +
            cellOf('cell', `${value}-length`, row, 2, String(value.length)),
          { value, label },
        )
      })
      const placeholder = {
        key: 'empty',
        section: 'body',
        value: undefined,
        disabled: false,
        selectable: false,
        placeholder: true,
      }
      const emptyRow = native(
        'empty',
        { key: 'empty' },
        cellOf('cell', 'empty-cell', placeholder, 0, 'No products').replace(
          '<td ',
          '<td colspan="3" ',
        ),
      )
      const footRow = {
        key: 'footer-row',
        section: 'footer',
        value: undefined,
        disabled: false,
        selectable: true,
        index: undefined,
      }
      const table =
        (caption ? native('caption', { key: 'caption' }, 'Products') : '') +
        native('header', { key: 'header' }, native('row', headerRow, head)) +
        native('body', { key: 'body' }, rows.join('') + emptyRow) +
        native(
          'footer',
          { key: 'footer' },
          native(
            'row',
            footRow,
            cellOf('cell', 'footer-blank', footRow, 0) +
              cellOf('rowHeader', 'footer-total', footRow, 1, 'Total') +
              cellOf('cell', 'footer-count', footRow, 2, '2'),
          ),
        )
      const label = caption ? {} : { 'aria-label': 'Products' }
      const html = `<${names('root')}${authoredOf(target, own).attributes ? ` ${authoredOf(target, own).attributes}` : ''}><table ${attributesOf(instance, 'root', label)}>${table}</table>${at('status', {})}</${names('root')}>`
      instance.destroy()
      return withoutId(html)
    },
  }
}

/** The lists lane of BN-707. */
export const listsWave5Builders = (): Record<string, WebBuilder> => ({
  'grid-list': gridList(),
  'infinite-scroll': infiniteScroll(),
  'sortable-list': sortableList(),
  'transfer-list': transferList(),
  virtualizer: virtualizer(),
  'data-table': dataTable(),
})
