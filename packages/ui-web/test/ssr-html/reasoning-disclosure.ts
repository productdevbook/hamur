import type { Primitive } from '@hamur/ui-core/primitive/index'
import {
  reasoningDisclosurePrimitive,
  reasoningDisclosureTags,
  reasoningDisclosureTimeText,
} from '@hamur/ui-dom/reasoning-disclosure'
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
import '../../src/reasoning-disclosure/index'

const BLOCK = reasoningDisclosurePrimitive as unknown as Primitive
const tags = reasoningDisclosureTags as Record<string, string>

/** The tree of `reasoningDisclosureTree`: the Time in the Trigger, a Viewport in the Panel. */
function reasoningDisclosure(): WebBuilder {
  // `nameOf` is read late: `builders` imports this module.
  const names = nameOf(BLOCK.name)
  return {
    tags,
    nameOf: names,
    authored: [
      ...optionNames(BLOCK),
      ...slotPropNames(BLOCK),
      'keep-mounted',
      'hidden-until-found',
    ],
    properties: (props) => ({ [names('root')]: authoredOf(BLOCK, props).properties }),
    markup({ keepMounted, hiddenUntilFound, triggerDisabled, ...props }) {
      const instance = serverInstance(BLOCK, props)
      const at = (slot: string, inner = '', own = '', given: Record<string, unknown> = {}) =>
        element(names(slot), tags[slot], attributesOf(instance, slot, given), inner, own)
      const panelProps = { keepMounted, hiddenUntilFound }
      const time = at('time', reasoningDisclosureTimeText(instance.state, instance.options))
      const panel = instance.part('panel' as never).evaluate(panelProps as never).present
        ? at('panel', at('viewport', 'The question asks for a list.'), '', panelProps)
        : ''
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root'),
        at('trigger', 'Thinking' + time, '', { disabled: triggerDisabled }) + panel + at('status'),
        authoredOf(BLOCK, props).attributes,
      )
      instance.destroy()
      return html
    },
  }
}

export const reasoningDisclosureBuilders = (): Record<string, WebBuilder> => ({
  'reasoning-disclosure': reasoningDisclosure(),
})
