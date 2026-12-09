import { autocompletePrimitive, autocompleteTags } from '@hamur/ui-dom/autocomplete'
import {
  comboboxIconGlyph,
  comboboxPrimitive,
  comboboxTags,
} from '@hamur/ui-dom/combobox-primitive'
import { listboxPrimitive, listboxTags } from '@hamur/ui-dom/listbox'
import { selectIconGlyph, selectPrimitive, selectTags } from '@hamur/ui-dom/select'
import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import {
  authoredOf,
  element,
  nameOf,
  optionNames,
  partOf,
  serverInstance,
  slotPropNames,
} from './builders'
import type { WebBuilder } from './builders'
import '../../src/listbox/index'
import '../../src/select/index'
import '../../src/combobox/index'
import '../../src/autocomplete/index'

type Props = Record<string, unknown>

const without = (tags: Record<string, string>, hiddenSlot: string) =>
  Object.fromEntries(Object.entries(tags).filter(([slot]) => slot !== hiddenSlot))

const CHECK = '✔️'

type At = ReturnType<typeof partOf>

/** A part the server leaves out while its primitive says it is absent, as the five render none. */
export const shown =
  (instance: AnyInstance, at: At): At =>
  (slot, props, ...rest) =>
    instance.part(slot as never, props as never).evaluate(props as never).present
      ? at(slot, props, ...rest)
      : ''

const withoutEmptyStyle = (html: string) => html.replace(/ style(?=[ >])/g, '')

/** The values `a` and `b` are the first two items of their parent, `c` is the group's. */
const itemSelectors = (names: (slot: string) => string, parent: string) => ({
  [`${parent} > ${names('item')}:nth-of-type(1)`]: { value: 'a' },
  [`${parent} > ${names('item')}:nth-of-type(2)`]: { value: 'b' },
  [`${names('group')} ${names('item')}`]: { value: 'c' },
})

/** Listbox: the items `a` and `b`, a group with `c`, a separator and the empty content. */
function listbox(): WebBuilder {
  const target = listboxPrimitive as unknown as Primitive
  const tags = listboxTags as Record<string, string>
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(target), ...slotPropNames(target)],
    properties: (props) => ({
      [names('root')]: authoredOf(target, props).properties,
      ...itemSelectors(names, names('root')),
    }),
    markup({ itemDisabled, keepMounted, ...props }) {
      // A server instance has no list engine to hold the selection: it reads it from the value. The
      // five's engine keys a multiple value by iterating it, so a string value is its characters.
      const value = (chosen: unknown) =>
        props.multiple && typeof chosen === 'string' ? [...chosen] : chosen
      const instance = serverInstance(target, {
        ...props,
        value: value(props.value),
        defaultValue: value(props.defaultValue),
        isItemEqualToValue: Object.is,
      })
      const at = shown(instance, partOf(instance, names, tags))
      const item = (value: string, key: number, disabled?: unknown, indicator = true) =>
        at(
          'item',
          { key, value, disabled: disabled ? true : undefined },
          at('itemText', {}, value) +
            (indicator
              ? at(
                  'itemIndicator',
                  { key, value, keepMounted: keepMounted ? true : undefined },
                  CHECK,
                )
              : ''),
        )
      const html = at(
        'root',
        {},
        item('a', 0) +
          item('b', 1, itemDisabled) +
          at('group', {}, at('groupLabel', {}, 'More') + item('c', 2, false, false)) +
          at('separator', {}) +
          at('empty', {}, 'None'),
      ).replace(
        /^(<[\w-]+)/,
        `$1 ${authoredOf(target, props).attributes} aria-label="${props['aria-label']}"`,
      )
      instance.destroy()
      return html
    },
  }
}

/** A popup list: the portal around the positioner, or the positioner in place (`inPlace`). */
function popupList(
  target: Primitive,
  allTags: Record<string, string>,
  hiddenSlot: string,
  {
    head,
    popup,
    items,
  }: {
    head(at: At, props: Props, instance: AnyInstance, names: (slot: string) => string): string
    popup(at: At, itemDisabled: unknown, props: Props): string
    items(names: (slot: string) => string, props: Props): Record<string, Props>
  },
): WebBuilder {
  const tags = { root: '', ...without(allTags, hiddenSlot) }
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(target), ...slotPropNames(target)],
    properties: (props) => ({
      [names('root')]: authoredOf(target, props).properties,
      ...items(names, props),
    }),
    markup({ inPlace, itemDisabled, ...props }) {
      const instance = serverInstance(target, { ...props, items: undefined })
      const at = shown(instance, partOf(instance, names, tags))
      const positioner = at('positioner', {}, at('popup', {}, popup(at, itemDisabled, props)))
      const placed = inPlace ? positioner : at('portal', {}, at('backdrop', {}) + positioner)
      const html = element(
        names('root'),
        tags.root ?? '',
        '',
        head(at, props, instance, names) + placed,
        authoredOf(target, props).attributes,
      )
      instance.destroy()
      return withoutEmptyStyle(html)
    },
  }
}

export function listBuilders(): Record<string, WebBuilder> {
  return {
    listbox: listbox(),
    select: popupList(
      selectPrimitive as unknown as Primitive,
      selectTags as Record<string, string>,
      'input',
      {
        items: (names) => itemSelectors(names, names('list')),
        head: (at, props) => {
          const chosen = props.value ?? props.defaultValue
          const text = chosen == null ? 'Pick one' : [chosen].flat().join(', ')
          return (
            at('label', {}, 'Letter') +
            at('trigger', {}, at('value', {}, text) + at('icon', {}, selectIconGlyph))
          )
        },
        popup: (at, itemDisabled) =>
          at('scrollUpArrow', {}) +
          at(
            'list',
            {},
            ['a', 'b']
              .map((value) =>
                at(
                  'item',
                  { key: value, value, disabled: value === 'b' && itemDisabled ? true : undefined },
                  at('itemText', {}, value) + at('itemIndicator', { value }, CHECK),
                ),
              )
              .join('') +
              at('separator', {}) +
              at(
                'group',
                {},
                at('groupLabel', {}, 'More') +
                  at('item', { key: 'c', value: 'c' }, at('itemText', {}, 'c')),
              ),
          ) +
          at('scrollDownArrow', {}) +
          at('arrow', {}),
      },
    ),
    combobox: comboboxLike(
      comboboxPrimitive as unknown as Primitive,
      comboboxTags as Record<string, string>,
      ' aria-label="Letter" placeholder="Pick one"',
    ),
    autocomplete: comboboxLike(
      autocompletePrimitive as unknown as Primitive,
      autocompleteTags as Record<string, string>,
      ' aria-label="Letter"',
      true,
    ),
  }
}

function comboboxLike(
  target: Primitive,
  allTags: Record<string, string>,
  input: string,
  filters = false,
): WebBuilder {
  const letters = (props: Props) =>
    ['a', 'b', 'c'].filter(
      (value) =>
        !filters ||
        props.mode === 'inline' ||
        props.mode === 'none' ||
        value.includes(String(props.value ?? props.defaultValue ?? '')),
    )
  return popupList(target, allTags, 'hiddenInput', {
    items: (names, props) =>
      Object.fromEntries(
        letters(props).map((value, index) => [
          `${names('list')} > ${names('item')}:nth-of-type(${index + 1})`,
          { value },
        ]),
      ),
    head: (at, props, instance, names) => {
      // The runtime derives the input's text and the Clear's visibility; a server writes them.
      const chosen = props.value ?? props.defaultValue
      const text = props.multiple || chosen == null ? '' : String(chosen)
      const { attrs } = instance.part('clear' as never, {} as never).evaluate({} as never)
      const clear = Object.entries({ ...attrs, 'data-visible': '' })
        .filter(([, value]) => value !== undefined)
        .map(([name, value]) => (value === '' ? name : `${name}="${value}"`))
        .join(' ')
      return at(
        'inputGroup',
        {},
        at('input', {}, '', `${input} value="${text}"`) +
          (text ? `<${names('clear')}><button ${clear}>x</button></${names('clear')}>` : '') +
          at('trigger', {}, at('icon', {}, comboboxIconGlyph)),
      )
    },
    popup: (at, itemDisabled, props) =>
      at('empty', {}) +
      at(
        'list',
        {},
        letters(props)
          .map((value) =>
            at(
              'item',
              { key: value, value, disabled: value === 'b' && itemDisabled ? true : undefined },
              value + (target.name === 'combobox' ? at('itemIndicator', { value }, CHECK) : ''),
            ),
          )
          .join(''),
      ),
  })
}
