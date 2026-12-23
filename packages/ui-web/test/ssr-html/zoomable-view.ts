import type { Primitive } from '@hamur/ui-core/primitive/index'
import {
  getZoomableViewInstructionsText,
  getZoomableViewValueText,
  zoomableViewPrimitive,
  zoomableViewTags,
} from '@hamur/ui-dom/zoomable-view'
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
import '../../src/zoomable-view/index'

const ROOT = zoomableViewPrimitive as unknown as Primitive
const tags = zoomableViewTags as Record<string, string>

/** The tree of `zoomableViewTree`: the Viewport, the buttons, Value and the two regions. */
function zoomableView(): WebBuilder {
  // `nameOf` is read late: `builders` imports this module.
  const names = nameOf(ROOT.name)
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(ROOT), ...slotPropNames(ROOT)],
    properties: (props) => ({ [names('root')]: authoredOf(ROOT, props).properties }),
    markup(props) {
      const instance = serverInstance(ROOT, props)
      const at = (slot: string, inner = '', given: Record<string, unknown> = {}) =>
        element(names(slot), tags[slot], attributesOf(instance, slot, given), inner)
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root'),
        at('viewport', at('content', 'Map of the valley')) +
          at('zoomIn', '+') +
          at('zoomOut', '-') +
          at('reset', 'Fit') +
          ['up', 'down', 'left', 'right']
            .map((direction) =>
              at('pan', direction[0].toUpperCase() + direction.slice(1), { direction }),
            )
            .join('') +
          at('value', getZoomableViewValueText(instance.state, instance.options)) +
          at('instructions', getZoomableViewInstructionsText(instance.state, instance.options)) +
          at('status'),
        authoredOf(ROOT, props).attributes,
      )
      instance.destroy()
      return html
    },
  }
}

export const zoomableViewBuilders = (): Record<string, WebBuilder> => ({
  'zoomable-view': zoomableView(),
})
