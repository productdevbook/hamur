import { menubarPrimitive, menubarTags } from '@hamur/ui-dom/menubar'
import { contextMenuPrimitive, contextMenuTags, menuPrimitive, menuTags } from '@hamur/ui-dom/menu'
import { navigationMenuPrimitive, navigationMenuTags } from '@hamur/ui-dom/navigation-menu'
import {
  createSpotlightCommandOptions,
  spotlightCommandPrimitive,
  spotlightCommandTags,
  spotlightPrimitive,
  spotlightTags,
} from '@hamur/ui-dom/spotlight'
import { separatorPrimitive } from '@hamur/ui-core/separator'
import type { Primitive } from '@hamur/ui-core/primitive/index'
import { renderAttributes } from '../../src/server'
import {
  authoredOf,
  element,
  nameOf,
  optionNames,
  partOf,
  serverInstance,
  slotPropNames,
} from './builders'
import { shown } from './lists'
import type { WebBuilder } from './builders'
import '../../src/menu/index'
import '../../src/context-menu/index'
import '../../src/menubar/index'
import '../../src/navigation-menu/index'
import '../../src/spotlight/index'

type At = (slot: string, inner?: string, own?: string, props?: Record<string, unknown>) => string

const SUBMENU_ROOT = 'hamur-menu-submenu-root'
const FILTER_PROVIDER = 'hamur-menu-filter-provider'

/** The portal's subtree of a menu: its positioner and popup, around `inner`. */
const placed = (at: At, inner: string, extra = '') => at('positioner', at('popup', inner + extra))

/** What the menu builders put in a popup: plain, linked, grouped, checkbox, radio and a submenu items. */
function content(at: At, itemDisabled: boolean, submenu: () => string) {
  const separator = `<hamur-separator ${renderAttributes(separatorPrimitive, 'root' as never)}></hamur-separator>`
  let count = 0
  const keyed = (slot: string, inner: (key: string) => string, own = '', props = {}) => {
    const key = `menu-part-${(count += 1)}`
    return at(slot, inner(key), own, { key, ...props })
  }
  const indicator = (slot: string, item: string) => at(slot, '', '', { item })
  return (
    keyed('item', () => 'Copy') +
    keyed('item', () => 'Cut', '', { disabled: itemDisabled }) +
    keyed('linkItem', () => 'Paste').replace('<a ', '<a href="#paste" ') +
    separator +
    keyed(
      'group',
      (group) =>
        at('groupLabel', 'View') +
        keyed(
          'checkboxItem',
          (key) => indicator('checkboxItemIndicator', key) + 'Ruler',
          'default-checked',
          { filterGroup: group },
        ) +
        keyed(
          'radioGroup',
          (radio) =>
            keyed('radioItem', (key) => indicator('radioItemIndicator', key) + 'A', 'value="a"', {
              group: radio,
            }) +
            keyed('radioItem', (key) => indicator('radioItemIndicator', key) + 'B', 'value="b"', {
              group: radio,
            }),
          'default-value="a"',
        ),
    ) +
    submenu()
  )
}

function menuLike(
  primitive: Primitive,
  partTags: unknown,
  kind: 'menu' | 'context-menu',
): WebBuilder {
  const tags: Record<string, string> = { root: '', ...(partTags as Record<string, string>) }
  const names = nameOf(primitive.name)
  return {
    tags: { ...tags, separator: 'div' },
    nameOf: (slot) => (slot === 'separator' ? 'hamur-separator' : names(slot)),
    authored: [
      ...optionNames(primitive),
      'keep-mounted',
      'default-checked',
      'default-value',
      'value',
    ],
    transparent: [SUBMENU_ROOT, FILTER_PROVIDER],
    properties: (props) => ({ [names('root')]: authoredOf(primitive, props).properties }),
    markup({ itemDisabled, keepMounted, filter, inPlace, ...props }) {
      const attributesOf =
        (given: Record<string, unknown>) => (slot: string, own?: Record<string, unknown>) =>
          renderAttributes(primitive, slot as never, given as never, own as never).replace(
            /(?:^| )style(?:="")?(?= |$)/,
            '',
          )
      const attributes = attributesOf({
        ...props,
        ...(filter ? { filter: {} } : {}),
        renderer: { rootId: 'menu-root' },
      })
      const at: At = (slot, inner = '', own = '', slotProps) =>
        element(names(slot), tags[slot], attributes(slot, slotProps), inner, own)
      const sub = (slot: string, own?: Record<string, unknown>) =>
        renderAttributes(
          menuPrimitive,
          slot as never,
          { renderer: { rootId: 'menu-submenu-root' } } as never,
          own as never,
        ).replace(/(?:^| )style(?:="")?(?= |$)/, '')
      const inSubmenu: At = (slot, inner = '', own = '', slotProps) =>
        element(names(slot), tags[slot], sub(slot, slotProps), inner, own)
      const submenu = () =>
        `<${SUBMENU_ROOT}>${inSubmenu('submenuTrigger', 'More', '', { key: 'menu-submenu' })}${inSubmenu(
          'portal',
          placed(inSubmenu, inSubmenu('item', 'Share', '', { key: 'menu-share' })),
          'data-base-ui-portal',
        )}</${SUBMENU_ROOT}>`
      const popupContent =
        (filter ? at('input').replace('<input ', '<input aria-label="Filter" ') : '') +
        content(at, Boolean(itemDisabled), submenu)
      const positioned = placed(at, popupContent)
      const portal = inPlace
        ? positioned
        : at('portal', positioned, `${keepMounted ? 'keep-mounted ' : ''}data-base-ui-portal`, {
            keepMounted,
          })
      const root = names('root')
      const trigger = at('trigger', kind === 'menu' ? 'Actions' : 'Area', '', {
        key: 'menu-trigger',
      })
      const body = `<${root} id="menu-root" ${authoredOf(primitive, props).attributes}>${trigger}${portal}</${root}>`
      const markup = filter ? `<${FILTER_PROVIDER}>${body}</${FILTER_PROVIDER}>` : body
      return markup.replace(/ id="menu-(?:part-\d+|submenu|share)"/g, '')
    },
  }
}

function menubar(): WebBuilder {
  const target = menubarPrimitive as unknown as Primitive
  const bar = nameOf(target.name)
  const menu = menuLike(menuPrimitive, menuTags, 'menu')
  return {
    tags: { ...menu.tags, root: '', menubar: menubarTags.root },
    nameOf: (slot) => (slot === 'menubar' ? bar('root') : menu.nameOf(slot)),
    authored: [...optionNames(target), ...(menu.authored ?? [])],
    transparent: menu.transparent,
    properties: ({ defaultOpen, ...props }) => ({
      [bar('root')]: authoredOf(target, props).properties,
      [menu.nameOf('root') + ':first-of-type']: defaultOpen ? { open: true } : {},
    }),
    markup({ menuDisabled, defaultOpen, inPlace, ...props }) {
      const menus = ['File', 'Edit']
        .map((name) => {
          const disabled = name === 'Edit' && menuDisabled === true
          return menu
            .markup({
              inPlace,
              ...(disabled ? { disabled: true } : {}),
              ...(name === 'File' && defaultOpen ? { defaultOpen: true } : {}),
            })
            .replace('>Actions<', `>${name}<`)
            .replace(' id="menu-trigger"', '')
            .replace(
              /<button ([^>]*)>(File|Edit)</,
              (_, attributes: string, label: string) =>
                `<button ${attributes.replace('tabindex="0"', 'tabindex="-1"')} role="menuitem"${
                  props.disabled === true ? ' disabled="" data-disabled=""' : ''
                }>${label}<`,
            )
        })
        .join('')
      return element(
        bar('root'),
        menubarTags.root,
        renderAttributes(menubarPrimitive, 'root' as never, props as never),
        menus,
        authoredOf(target, props).attributes,
      )
    },
  }
}

function navigationMenu(): WebBuilder {
  const primitive = navigationMenuPrimitive as unknown as Primitive
  const names = nameOf(primitive.name)
  const tags: Record<string, string> = { ...navigationMenuTags }
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(primitive), 'keep-mounted', 'value'],
    properties: (props) => ({ [names('root')]: authoredOf(primitive, props).properties }),
    markup({ keepMounted, triggerDisabled, inPlace, ...props }) {
      const own = (slot: string, value?: string, extra?: Record<string, unknown>) =>
        renderAttributes(
          primitive,
          slot as never,
          props as never,
          { key: value, ...extra } as never,
        ).replace(/(?:^| )style(?:="")?(?= |$)/, '')
      const at = (
        slot: string,
        inner = '',
        authored = '',
        value?: string,
        extra?: Record<string, unknown>,
      ) => element(names(slot), tags[slot], own(slot, value, extra), inner, authored)
      const items = ['item-1', 'item-2']
        .map((value) =>
          at(
            'item',
            at(
              'trigger',
              `${value}${at('icon', '▼', '', value)}`,
              '',
              value,
              value === 'item-2' && triggerDisabled ? { disabled: true } : {},
            ) +
              at(
                'content',
                at('link', `${value} link`).replace('<a ', `<a href="#${value}" `),
                keepMounted ? 'keep-mounted' : 'data-unmounted',
                value,
                keepMounted ? { keepMounted: true } : {},
              ),
            `value="${value}"`,
            value,
          ),
        )
        .join('')
      const last = at(
        'item',
        at('link', 'Top', 'active', undefined, { active: true }).replace('<a ', '<a href="#top" '),
      )
      const list = at('list', items + last)
      const positioned = at('positioner', at('popup', at('arrow') + at('viewport')))
      const portal = inPlace
        ? positioned
        : at(
            'portal',
            positioned,
            `${keepMounted ? 'keep-mounted ' : ''}data-base-ui-portal`,
            undefined,
            { keepMounted },
          )
      const rootAttributes = renderAttributes(primitive, 'root' as never, props as never)
      return `<${names('root')} ${authoredOf(primitive, props).attributes} ${rootAttributes}>${list}${portal}</${names('root')}>`
    },
  }
}

function spotlight(): WebBuilder {
  const primitive = spotlightPrimitive as unknown as Primitive
  const command = spotlightCommandPrimitive as unknown as Primitive
  const names = nameOf(primitive.name)
  const commandTags = Object.fromEntries(
    Object.entries(spotlightCommandTags).filter(([slot]) => slot !== 'hiddenInput'),
  ) as Record<string, string>
  const tags: Record<string, string> = { root: '', ...spotlightTags, ...commandTags }
  const letters = (text: string) => ['a', 'b', 'c'].filter((value) => value.includes(text))
  const queryOf = (props: Record<string, unknown>) =>
    String(props.value ?? props.defaultValue ?? '')
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(primitive), ...slotPropNames(command), 'keep-mounted'],
    properties: (props) => ({
      [names('root')]: { ...authoredOf(primitive, props).properties, items: ['a', 'b', 'c'] },
      ...Object.fromEntries(
        letters(queryOf(props)).map((value, index) => [
          `${names('list')} > ${names('item')}:nth-of-type(${index + 1})`,
          { value },
        ]),
      ),
    }),
    markup({ itemDisabled, keepMounted, inPlace, ...props }) {
      const attributes = (slot: string) =>
        renderAttributes(primitive, slot as never, props as never).replace(
          /(?:^| )style(?:="")?(?= |$)/,
          '',
        )
      const at = (slot: string, inner = '', own = '') =>
        element(names(slot), tags[slot], attributes(slot), inner, own)
      const text = queryOf(props)
      const root = serverInstance(primitive, { ...props, items: ['a', 'b', 'c'] })
      const instance = serverInstance(
        command,
        createSpotlightCommandOptions(root)(root.state as never, root.options as never),
      )
      const part = shown(instance, partOf(instance, names, tags))
      const list = letters(text)
        .map((value) =>
          part(
            'item',
            { key: value, value, disabled: value === 'b' && itemDisabled ? true : undefined },
            value,
          ),
        )
        .join('')
      const popup = at(
        'popup',
        at('title', 'Commands') +
          part('input', {}, '', ` aria-label="Search commands" value="${text}"`) +
          part('empty', {}) +
          part('status', {}) +
          part('list', {}, list) +
          at('close', 'Close'),
      )
      const placed = inPlace
        ? at('backdrop') + popup
        : at('portal', at('backdrop') + popup, keepMounted ? 'keep-mounted' : '')
      const rootName = names('root')
      instance.destroy()
      root.destroy()
      return `<${rootName} ${authoredOf(primitive, props).attributes}>${at('trigger', 'Open')}${placed}</${rootName}>`
    },
  }
}

export const menuBuilders = (): Record<string, WebBuilder> => ({
  menu: menuLike(menuPrimitive, menuTags, 'menu'),
  'context-menu': menuLike(contextMenuPrimitive, contextMenuTags, 'context-menu'),
  menubar: menubar(),
  'navigation-menu': navigationMenu(),
  spotlight: spotlight(),
})
