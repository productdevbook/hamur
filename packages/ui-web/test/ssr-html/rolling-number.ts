import type { RollingNumberPlace } from '@hamur/ui-core'
import type { Primitive } from '@hamur/ui-core/primitive/index'
import {
  getRollingNumberDisplay,
  getRollingNumberText,
  rollingNumberPrimitive,
  rollingNumberTags,
} from '@hamur/ui-dom/rolling-number'
import { attributesOf, authoredOf, element, nameOf, optionNames, serverInstance } from './builders'
import type { WebBuilder } from './builders'
import '../../src/rolling-number/index'

const ROOT = rollingNumberPrimitive as unknown as Primitive

/** The tree of `rollingNumberTree`: the parts the Root renders, on the server. */
function rollingNumber(): WebBuilder {
  const names = nameOf(ROOT.name)
  const tags = rollingNumberTags as Record<string, string>
  return {
    tags,
    nameOf: names,
    authored: optionNames(ROOT),
    properties: (props) => ({ [names('root')]: authoredOf(ROOT, props).properties }),
    markup(props) {
      const instance = serverInstance(ROOT, props)
      const view = instance.view(undefined)
      const state = view.state as never
      const options = view.options as never
      const part = (slot: string, inner = '', own: Record<string, unknown> = {}) =>
        `<${tags[slot]} ${attributesOf(instance, slot, own)}>${inner}</${tags[slot]}>`
      const place = (item: RollingNumberPlace) =>
        item.kind === 'text'
          ? part('text', item.text, { place: item })
          : part(
              'digit',
              item.glyphs.map((glyph) => part('glyph', glyph.text, { glyph })).join(''),
              { place: item },
            )
      const display = getRollingNumberDisplay(state, options)
      const run = display.number.length ? part('number', display.number.map(place).join('')) : ''
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root'),
        part('value', getRollingNumberText(state, options)) +
          part(
            'display',
            display.before.map(place).join('') + run + display.after.map(place).join(''),
          ) +
          (props.announce ? part('status') : ''),
        authoredOf(ROOT, props).attributes,
      )
      instance.destroy()
      return html
    },
  }
}

export const rollingNumberBuilders = (): Record<string, WebBuilder> => ({
  'rolling-number': rollingNumber(),
})
