import type { Primitive } from '@hamur/ui-core/primitive/index'
import { logJumpLabel, logPrimitive, logTags } from '@hamur/ui-dom/log'
import {
  attributesOf,
  authoredOf,
  element,
  nameOf,
  optionNames,
  serverInstance,
  slotPropNames,
} from './builders'
import type { WebBuilder } from './builders'
import '../../src/log/index'

const LOG = logPrimitive as unknown as Primitive
const tags = logTags as Record<string, string>

/** The tree of `logTree`: a named Viewport of three Items, the last one pending. */
function log(): WebBuilder {
  // `nameOf` is read late: `builders` imports this module.
  const names = nameOf(LOG.name)
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(LOG), ...slotPropNames(LOG)],
    properties: (props) => ({ [names('root')]: authoredOf(LOG, props).properties }),
    markup({ renderBeforeHydration: _, keepMounted: __, nativeButton: ___, ...props }) {
      const instance = serverInstance(LOG, props)
      const at = (slot: string, inner = '', own = '', given: Record<string, unknown> = {}) =>
        element(names(slot), tags[slot], attributesOf(instance, slot, given), inner, own)
      const item = (text: string, key: number, pending = false) =>
        at('item', text, pending ? 'pending' : '', { key: String(key), pending })
      const jump = instance.part('jumpToEnd' as never).evaluate({} as never).present
        ? at('jumpToEnd', logJumpLabel(instance.state, instance.options))
        : ''
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root'),
        at(
          'viewport',
          at('content', item('Installing', 1) + item('Compiling', 2) + item('Testing', 3, true)),
          'aria-label="Build output" style="height:100px;overflow:auto"',
        ) +
          jump +
          at('status'),
        authoredOf(LOG, props).attributes,
      )
      instance.destroy()
      return html
    },
  }
}

export const logBuilders = (): Record<string, WebBuilder> => ({ log: log() })
