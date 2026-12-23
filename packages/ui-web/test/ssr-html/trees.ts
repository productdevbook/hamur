import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import type { CascaderColumn } from '@hamur/ui-core/cascader'
import {
  CASCADER_ICON,
  CASCADER_ITEM_ICON,
  cascaderColumnsOf,
  cascaderControllerOf,
  cascaderPrimitive,
  cascaderTags,
  cascaderValueText,
  getCascaderTriggerAttrs,
  isCascaderEmpty,
} from '@hamur/ui-dom/cascader'
import type { CascaderOptions, CascaderView } from '@hamur/ui-dom/cascader'
import { jsonTreeViewPrimitive, jsonTreeViewTags } from '@hamur/ui-dom/json-tree-view'
import type { JsonTreeViewApi, JsonTreeViewTextPiece } from '@hamur/ui-dom/json-tree-view'
import type { JsonTreeViewNode } from '@hamur/ui-core'
import { popoverPrimitive } from '@hamur/ui-dom/popover'
import {
  getTreeGroupAnimationOverride,
  getTreeRowInfo,
  treeGroupPrimitive,
  treeGroupTags,
  treePrimitive,
  treeTags,
} from '@hamur/ui-dom/tree'
import type { TreeApi, TreeItemRow, TreeOptions, TreeView } from '@hamur/ui-dom/tree'
import {
  TREE_SELECT_ICON,
  getTreeSelectTriggerAttrs,
  isTreeSelectEmpty,
  treeSelectPrimitive,
  treeSelectTags,
  treeSelectValueText,
} from '@hamur/ui-dom/tree-select'
import type { VirtualizerView, VirtualizerOptions } from '@hamur/ui-dom/virtualizer'
import {
  getVirtualizerPartView,
  virtualizerPrimitive,
  virtualizerTags,
} from '@hamur/ui-dom/virtualizer'
import { createVirtualizerHost } from '@hamur/ui-dom/virtualizer-host'
import { ELEMENT_PREFIX } from '../../src/internals/prefix'
import { authoredOf, optionNames, serverInstance, slotPropNames } from './builders'
import type { WebBuilder } from './builders'
import { attrsOf, defined, namespace, popoverNames } from './pickers'
import '../../src/tree/index'
import '../../src/tree-select/index'
import '../../src/cascader/index'
import '../../src/json-tree-view/index'

type Props = Record<string, unknown>

const NOOP = () => {}
const GROUP = treeGroupPrimitive as unknown as Primitive
const POPOVER = popoverPrimitive as unknown as Primitive

const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)

/** Each slot of `tags` as `<root>-<slot>`, the root itself as `root`. */
const elementsOf = (root: string, tags: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(tags).map(([slot, tag]) => [
      slot,
      [slot === 'root' ? root : `${root}-${kebab(slot)}`, tag] as const,
    ]),
  )

/** An `aria-*` boolean as the five write it, `"false"` included. */
const aria = (attrs: Props) =>
  Object.fromEntries(
    Object.entries(attrs).map(([name, value]) => [
      name,
      name.startsWith('aria-') && typeof value === 'boolean' ? String(value) : value,
    ]),
  )

/** A Group's attributes, with the keyframes an open Group skips on its first render. */
const groupAttrs = (group: AnyInstance, props: Props = {}) => {
  const attrs = attrsOf(group, 'panel', props)
  return getTreeGroupAnimationOverride(group)
    ? { ...attrs, style: `${(attrs.style as string | undefined) ?? ''};animation-name:none` }
    : attrs
}

/** A value option of the state wrapped for `multiple`, with its callback when it is controlled. */
const valueOptions = (props: Props) => {
  const wrap = wrapFor(props.multiple)
  return {
    ...props,
    value: wrap(props.value),
    defaultValue: wrap(props.defaultValue),
    onValueChange: props.value === undefined ? undefined : NOOP,
  }
}

/** The ids an Item and its Content take when they bind, and the reference to them: the server template has none. */
const withoutId = ({
  id: _,
  'aria-labelledby': __,
  'aria-owns': ___,
  'aria-describedby': ____,
  ...attrs
}: Props) => attrs

/** A single value wrapped for `multiple`, as the five's builders write it. */
const wrapFor = (multiple: unknown) => (entry: unknown) =>
  multiple && entry != null && !Array.isArray(entry) ? [entry] : entry

/** A tree's rows: each node's row, its parent's value and the members under it. */
interface Node {
  name: string
  row: TreeItemRow
  parent: string | null
  members: Node[]
}

function nodes(spec: readonly (string | [string, string[]])[], parent: Node | null = null): Node[] {
  return spec.map((entry) => {
    const [name, members] = typeof entry === 'string' ? [entry, []] : entry
    const level = parent ? parent.row.level + 1 : 1
    const row = {
      key: `k-${name}`,
      value: name,
      level,
      active: false,
      contentId: `k-${name}-content`,
    }
    const node: Node = { name, row, parent: parent?.name ?? null, members: [] }
    node.members = nodes(members, node)
    return node
  })
}

const FILES = nodes([['a', ['a1', 'a2']], 'b'])

/**
 * The rows of a tree as the five's builders write them: each Item with its Content (Toggle,
 * Indicator and Text), and its Group of members, `hidden` while it is closed (an absent part).
 */
function treeRows(
  space: ReturnType<typeof namespace>,
  instance: AnyInstance,
  made: AnyInstance[],
  { itemDisabled, keepMounted }: Props,
  list: readonly Node[],
): string {
  return list
    .map((node) => {
      const own = { row: node.row }
      const disabled = Boolean(itemDisabled) && node.name === 'b'
      const content = space.at(
        'itemContent',
        withoutId(attrsOf(instance, 'itemContent', own)),
        space.at('itemToggle', attrsOf(instance, 'itemToggle', own), '▸') +
          space.at('itemIndicator', attrsOf(instance, 'itemIndicator', own), '✓') +
          space.at('itemText', attrsOf(instance, 'itemText', own), node.name),
      )
      let group = ''
      if (node.members.length) {
        const each = serverInstance(GROUP, { root: instance, row: node.row })
        made.push(each)
        group = space.at(
          'group',
          groupAttrs(each, { keepMounted: Boolean(keepMounted) }),
          treeRows(space, instance, made, { itemDisabled, keepMounted }, node.members),
          keepMounted ? 'keep-mounted' : '',
        )
      }
      return space.at(
        'item',
        withoutId(
          attrsOf(instance, 'item', {
            key: node.row.key,
            value: node.name,
            parent: node.parent,
            level: node.row.level,
            contentId: node.row.contentId,
            virtual: false,
            disabled,
          }),
        ),
        content + group,
        `value="${node.name}"${disabled ? ' disabled' : ''}`,
      )
    })
    .join('')
}

/** The neutral builder's Tree options for a state. */
const treeOptions = ({ itemDisabled: _, keepMounted: __, expanded, ...props }: Props) => ({
  ...valueOptions(props),
  defaultExpanded: expanded ? ['a'] : undefined,
})

/** Tree as the five's builder writes it: two root Items, the first with a Group of two, the Empty and the status region after the Root. */
function tree(): WebBuilder {
  const target = treePrimitive as unknown as Primitive
  const root = `${ELEMENT_PREFIX}-tree`
  const space = namespace({
    ...elementsOf(root, treeTags),
    group: [`${root}-group`, treeGroupTags.panel],
  })
  return {
    tags: space.tags,
    nameOf: space.names,
    authored: [...optionNames(target), ...slotPropNames(target), 'keep-mounted', 'value'],
    rootOptions: treeOptions,
    properties: (props) => ({ [root]: authoredOf(target, treeOptions(props)).properties }),
    markup(props) {
      const options = treeOptions(props)
      const instance = serverInstance(target, options)
      const made: AnyInstance[] = [instance]
      const authored = authoredOf(target, options).attributes
      const html =
        space.at(
          'root',
          attrsOf(instance, 'root'),
          treeRows(space, instance, made, props, FILES) +
            space.at('empty', attrsOf(instance, 'empty'), 'No files'),
          `${authored} aria-label="Files"`.trim(),
        ) + space.at('status', attrsOf(instance, 'status'))
      for (const each of made) each.destroy()
      return html
    },
  }
}

/**
 * TreeSelect as the five's builder writes it: the Trigger with its Value and Icon, the Clear, and
 * the Positioner (in the Portal unless `inPlace`) with the Popup of the Input, the Tree of the
 * files, its status region, the Empty and the Status.
 */
function treeSelect(): WebBuilder {
  const target = treeSelectPrimitive as unknown as Primitive
  const root = `${ELEMENT_PREFIX}-tree-select`
  const space = namespace({
    root: [root, ''],
    ...elementsOf(root, treeSelectTags),
    ...popoverNames(root),
    group: [`${root}-group`, treeGroupTags.panel],
  })
  return {
    tags: space.tags,
    nameOf: space.names,
    transparent: [root],
    authored: [
      ...[...optionNames(target), ...slotPropNames(target)].filter((name) => name !== 'aria-label'),
      'value',
      'placeholder',
    ],
    rootOptions: valueOptions,
    properties: ({ inPlace: _, ...props }) => ({
      [root]: authoredOf(target, valueOptions(props)).properties,
    }),
    markup({ inPlace, ...props }) {
      const options = valueOptions(props)
      const instance = serverInstance(target, options)
      const popover = serverInstance(POPOVER, { modal: true })
      const made: AnyInstance[] = [instance, popover]
      const disabled = Boolean(props.disabled)
      const {
        disabled: _,
        id: __,
        'data-disabled': ___,
        ...triggerAttrs
      } = getTreeSelectTriggerAttrs(instance, { disabled })
      const { state, options: view } = instance.view(undefined)
      const valueText = isTreeSelectEmpty(state, view)
        ? 'Choose a file'
        : treeSelectValueText(state, view)
      const trigger = space.at(
        'trigger',
        {
          ...attrsOf(popover, 'trigger', { disabled }),
          ...defined(aria(triggerAttrs)),
          'aria-label': 'File',
        },
        space.at('value', attrsOf(instance, 'value'), valueText, 'placeholder="Choose a file"') +
          space.at('icon', attrsOf(instance, 'icon'), TREE_SELECT_ICON),
      )
      const positioner = space.at(
        'positioner',
        attrsOf(popover, 'positioner'),
        space.at(
          'popup',
          attrsOf(popover, 'popup'),
          space.at('input', { ...attrsOf(instance, 'input'), 'aria-label': 'Filter' }) +
            space.at(
              'tree',
              withoutId({ ...attrsOf(instance, 'tree'), 'aria-label': 'Files' }),
              treeRows(space, instance, made, {}, FILES),
            ) +
            space.at('treeStatus', attrsOf(instance, 'treeStatus')) +
            space.at('empty', attrsOf(instance, 'empty'), 'No files') +
            space.at('status', attrsOf(instance, 'status')),
        ),
      )
      const html = `<${root} ${authoredOf(target, options).attributes}>${trigger}${space.at(
        'clear',
        attrsOf(instance, 'clear', { hasChildren: false }),
      )}${inPlace ? positioner : space.at('portal', attrsOf(popover, 'portal'), positioner)}</${root}>`
      for (const each of made) each.destroy()
      return html
    },
  }
}

const PLACES: Record<string, string[]> = { asia: ['japan'], japan: ['tokyo'], europe: ['paris'] }

const getItemChildren = (item: string) => PLACES[item]
const itemToStringLabel = (item: string) => item.toUpperCase()

/** The neutral builder's Cascader options for a state. */
const cascaderOptions = (props: Props) => ({
  ...valueOptions(props),
  items: ['asia', 'europe'],
  getItemChildren,
  itemToStringLabel,
})

/**
 * Cascader as the five's builder writes it: a Label, then the Input, the Columns of the open path
 * (each Item with its Indicator, Text and Icon) and the Empty with `inline`, else the Trigger with
 * its Value and Icon, the Clear, and the Positioner (in the Portal unless `inPlace`) with the Popup
 * of the Input, the Columns, the Empty and the Status. The Columns' status region follows them.
 */
function cascader(): WebBuilder {
  const target = cascaderPrimitive as unknown as Primitive
  const root = `${ELEMENT_PREFIX}-cascader`
  const space = namespace({
    root: [root, ''],
    ...elementsOf(root, cascaderTags),
    ...popoverNames(root),
  })
  return {
    tags: space.tags,
    nameOf: space.names,
    transparent: [root],
    authored: [
      ...[...optionNames(target), ...slotPropNames(target)].filter((name) => name !== 'aria-label'),
      'placeholder',
    ],
    rootOptions: cascaderOptions,
    properties: ({ inPlace: _, inline: __, ...props }) => ({
      [root]: authoredOf(target, cascaderOptions(props)).properties,
    }),
    markup({ inPlace, inline, ...props }) {
      const options = cascaderOptions(props)
      const instance = serverInstance(target, options)
      const popover = serverInstance(POPOVER, { modal: true })
      const { state, options: view } = instance.view(undefined)
      const controller = cascaderControllerOf(state as CascaderView, view as CascaderOptions)
      const inPopup = !inline
      const item = (value: unknown, column: CascaderColumn, key: string) => {
        const row = { value, column }
        return space.at(
          'item',
          withoutId(attrsOf(instance, 'item', { key, value, column })),
          space.at('itemIndicator', attrsOf(instance, 'itemIndicator', { key, row }), '✓') +
            space.at(
              'itemText',
              attrsOf(instance, 'itemText', { row }),
              controller.getItemText(value, Boolean(column.results)),
            ) +
            space.at('itemIcon', attrsOf(instance, 'itemIcon', { key, row }), CASCADER_ITEM_ICON),
        )
      }
      const columns =
        space.at(
          'columns',
          withoutId({
            ...attrsOf(instance, 'columns', { 'aria-label': 'Places', inPopup }),
            'aria-label': 'Places',
          }),
          cascaderColumnsOf(state, view)
            .map((column, index) =>
              space.at(
                'column',
                withoutId(attrsOf(instance, 'column', { key: `c${index}`, column })),
                column.items.map((value, at) => item(value, column, `i${index}-${at}`)).join(''),
              ),
            )
            .join(''),
        ) + space.at('columnsStatus', attrsOf(instance, 'columnsStatus'))
      const input = space.at('input', {
        ...attrsOf(instance, 'input', { inPopup }),
        'aria-label': 'Search',
      })
      const empty = space.at('empty', attrsOf(instance, 'empty'), 'No places')
      const label = space.at('label', withoutId(attrsOf(instance, 'label')), 'Place')
      let body: string
      if (inline) body = input + columns + empty
      else {
        const disabled = Boolean(props.disabled)
        const {
          disabled: _,
          id: __,
          'data-disabled': ___,
          ...triggerAttrs
        } = getCascaderTriggerAttrs(instance, { disabled })
        const trigger = space.at(
          'trigger',
          withoutId({
            ...attrsOf(popover, 'trigger', { disabled }),
            ...defined(aria(triggerAttrs)),
          }),
          space.at(
            'value',
            withoutId(attrsOf(instance, 'value')),
            isCascaderEmpty(state, view) ? 'Choose a place' : cascaderValueText(state, view),
            'placeholder="Choose a place"',
          ) + space.at('icon', attrsOf(instance, 'icon'), CASCADER_ICON),
        )
        const positioner = space.at(
          'positioner',
          attrsOf(popover, 'positioner'),
          space.at(
            'popup',
            attrsOf(popover, 'popup'),
            input + columns + empty + space.at('status', attrsOf(instance, 'status')),
          ),
        )
        body =
          trigger +
          space.at('clear', attrsOf(instance, 'clear', { hasChildren: false })) +
          (inPlace ? positioner : space.at('portal', attrsOf(popover, 'portal'), positioner))
      }
      const html = `<${root} ${authoredOf(target, options).attributes}>${label}${body}</${root}>`
      instance.destroy()
      popover.destroy()
      return html
    },
  }
}

const ADA = { name: 'Ada', tags: ['math', 'code'], born: 1815, alive: false }

const escapeText = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** Text pieces as the Key and the Value write them: a match in a `<mark>`. */
const piecesHtml = (pieces: readonly JsonTreeViewTextPiece[]) =>
  pieces
    .map((piece) =>
      piece.match ? `<mark>${escapeText(piece.text)}</mark>` : escapeText(piece.text),
    )
    .join('')

/** The neutral builder's JsonTreeView options for a state. */
const jsonOptions = ({ empty, keyed: _, ...props }: Props) => ({
  ...props,
  value: empty ? {} : ADA,
})

/**
 * JsonTreeView as the five's builder writes it: the Root's `<template>` (the row: the Toggle, the
 * Key with `keyed`, the Value, the Count and the Group), its copies for the shown nodes (a Group's
 * members while it is open) and the Empty, then the status region and the descriptions. The
 * copies are the Root's first render, which it keeps when it upgrades.
 */
function jsonTreeView(): WebBuilder {
  const target = jsonTreeViewPrimitive as unknown as Primitive
  const root = `${ELEMENT_PREFIX}-json-tree-view`
  const virtualizer = `${ELEMENT_PREFIX}-virtualizer`
  const space = namespace({
    ...elementsOf(root, jsonTreeViewTags),
    group: [`${root}-group`, treeGroupTags.panel],
    virtualizer: [virtualizer, virtualizerTags.root],
    virtualizerSpacer: [`${virtualizer}-spacer`, virtualizerTags.spacer],
    virtualizerRow: [`${virtualizer}-row`, virtualizerTags.row],
    virtualizerWindow: [`${virtualizer}-window`, virtualizerTags.window],
  })
  const names = (slot: string) => space.names(slot)
  return {
    tags: space.tags,
    nameOf: space.names,
    transparent: ['template'],
    authored: [...optionNames(target), ...slotPropNames(target)].filter(
      (name) => name !== 'aria-label',
    ),
    rootOptions: jsonOptions,
    properties: (props) => ({ [root]: authoredOf(target, jsonOptions(props)).properties }),
    markup(props) {
      const options = jsonOptions(props)
      const instance = serverInstance(target, options)
      const api = instance.api as unknown as JsonTreeViewApi
      const made: AnyInstance[] = [instance]
      const { state, options: view } = instance.view(undefined)
      const row = `<${names('item')}><${names('itemContent')}><${names('itemToggle')}>▸</${names('itemToggle')}>${
        props.keyed ? `<${names('key')}></${names('key')}>` : ''
      }<${names('value')}></${names('value')}><${names('count')}></${names('count')}></${names('itemContent')}><${names('group')}></${names('group')}></${names('item')}>`
      const rows = (
        list: readonly JsonTreeViewNode[],
        parent: TreeItemRow | null,
        index?: number,
      ): string =>
        list
          .map((node) => {
            const level = parent ? parent.level + 1 : 1
            const own: TreeItemRow = {
              key: `k-${node.id}`,
              value: node.id,
              level,
              active: false,
              contentId: `k-${node.id}-content`,
            }
            const at = { row: own }
            const group = serverInstance(GROUP, { root: instance, row: own })
            made.push(group)
            const open = getTreeRowInfo(state as TreeView, view as TreeOptions, own).expanded
            return space.at(
              'item',
              withoutId(
                attrsOf(instance, 'item', {
                  key: own.key,
                  value: node.id,
                  parent: parent?.value ?? null,
                  level,
                  contentId: own.contentId,
                  virtual: index !== undefined,
                  index,
                  node,
                }),
              ),
              space.at(
                'itemContent',
                withoutId(attrsOf(instance, 'itemContent', at)),
                space.at('itemToggle', attrsOf(instance, 'itemToggle', at), '▸') +
                  (props.keyed
                    ? space.at(
                        'key',
                        attrsOf(instance, 'key', at),
                        piecesHtml(api.json.getKeyPieces(node)),
                      )
                    : '') +
                  space.at(
                    'value',
                    attrsOf(instance, 'value', at),
                    piecesHtml(api.json.getValuePieces(node)),
                  ) +
                  space.at(
                    'count',
                    attrsOf(instance, 'count', at),
                    escapeText(api.json.getCountText(node)),
                  ),
              ) +
                (index === undefined
                  ? space.at(
                      'group',
                      groupAttrs(group),
                      open ? rows(api.getMembers(node), own) : '',
                    )
                  : ''),
            )
          })
          .join('')
      // Use the same flat rows as the tree's virtualizer host on the client.
      const virtual = () => {
        const collection = (api as unknown as TreeApi).controller.getRows()
        const each = serverInstance(virtualizerPrimitive as unknown as Primitive, {
          scrollElement: null,
          host: createVirtualizerHost({
            componentName: 'JsonTreeView',
            itemAria: 'none',
            registry: (api as unknown as TreeApi).virtualizer,
          }),
          hostState: { collection, groups: null, activeItem: null, columns: null },
        })
        made.push(each)
        const { snapshot } = getVirtualizerPartView(
          each.state as VirtualizerView,
          each.options as VirtualizerOptions,
        )
        const content = snapshot.sections
          .flatMap((section) => section.rows)
          .map((entry) =>
            space.at(
              'virtualizerRow',
              attrsOf(each, 'row', { key: entry.key, row: entry }),
              entry.items
                .map((index) => {
                  const node = api.getNode(collection[index]!.value)
                  if (!node) throw new Error('Missing JSON node')
                  return rows([node], null, index)
                })
                .join(''),
            ),
          )
          .join('')
        const spacer = attrsOf(each, 'spacer')
        const window = attrsOf(each, 'window')
        return space.at(
          'virtualizer',
          attrsOf(each, 'root'),
          (spacer.style ? space.at('virtualizerSpacer', spacer) : '') +
            (window.style ? space.at('virtualizerWindow', window, content) : ''),
        )
      }
      const descriptions = api
        .getDescriptions()
        .map((description) => `<span>${escapeText(description.text)}</span>`)
        .join('')
      const html =
        space.at(
          'root',
          attrsOf(instance, 'root'),
          `<template>${row}</template>` +
            (props.virtualized ? virtual() : rows(api.getRoots(), null)) +
            space.at('empty', attrsOf(instance, 'empty'), escapeText(api.getLabels().noMatches)),
          `${authoredOf(target, options).attributes} aria-label="Data"`.trim(),
        ) +
        space.at('status', attrsOf(instance, 'status')) +
        space.at('descriptions', attrsOf(instance, 'descriptions'), descriptions)
      for (const each of made) each.destroy()
      return html
    },
  }
}

export const treesBuilders = (): Record<string, WebBuilder> => ({
  tree: tree(),
  'tree-select': treeSelect(),
  cascader: cascader(),
  'json-tree-view': jsonTreeView(),
})
