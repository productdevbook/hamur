import type { Primitive } from '@hamur/ui-core/primitive/index'
import { getRepeaterInstructions, repeaterPrimitive, repeaterTags } from '@hamur/ui-dom/repeater'
import type { RepeaterOptions } from '@hamur/ui-dom/repeater'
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
import '../../src/repeater/index'

const ROOT = repeaterPrimitive as unknown as Primitive

/** The tree of `repeaterTree`: a Handle, the item, MoveButtons and a Remove per row, then Add and Undo. */
function repeater(): WebBuilder {
  // `nameOf` is read late: `builders` imports this module.
  const names = nameOf(ROOT.name)
  const tags = repeaterTags as Record<string, string>
  const entries = (props: Record<string, unknown>) =>
    (props.value ?? props.defaultValue ?? []) as string[]
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(ROOT), ...slotPropNames(ROOT)],
    properties: (props) => ({
      [names('root')]: authoredOf(ROOT, props).properties,
      ...Object.fromEntries(
        entries(props).map((value, index) => [
          `${names('item')}:nth-of-type(${index + 1})`,
          { value },
        ]),
      ),
    }),
    markup(props) {
      const instance = serverInstance(ROOT, props)
      const part = partOf(instance, names, tags)
      const at = (slot: string, slotProps: Record<string, unknown> = {}, inner = '') =>
        instance.part(slot as never, slotProps as never).evaluate(slotProps as never).present
          ? part(slot, slotProps, inner)
          : ''
      const move = (to: string, text: string, inItem: Record<string, unknown>) =>
        at('moveButton', { key: `${to}-${inItem.item}`, to, ...inItem }, text).replace(
          `<${names('moveButton')}`,
          `$& to="${to}"`,
        )
      const items = entries(props).map((value) => {
        const inItem = { item: value, inItem: true }
        return at(
          'item',
          { key: value, value },
          at('handle', { key: `handle-${value}`, ...inItem }) +
            value +
            move('previous', 'Up', inItem) +
            move('next', 'Down', inItem) +
            at('remove', { key: `remove-${value}`, ...inItem }, 'Remove'),
        )
      })
      const instructions = getRepeaterInstructions(instance.options as unknown as RepeaterOptions)
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root'),
        at('list', {}, items.join('')) +
          at('add', {}, 'Add') +
          at('undo', {}, 'Undo') +
          at('instructions', {}, instructions) +
          at('atMin') +
          at('atMax') +
          at('status'),
        authoredOf(ROOT, props).attributes,
      )
      instance.destroy()
      // The elements generate their ids when they upgrade: a server template has none.
      return html.replace(/ id="[^"]*"/g, '')
    },
  }
}

export const repeaterBuilders = (): Record<string, WebBuilder> => ({ repeater: repeater() })
