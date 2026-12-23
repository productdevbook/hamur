import type { Primitive } from '@hamur/ui-core/primitive/index'
import { storiesPrimitive, storiesTags } from '@hamur/ui-dom/stories'
import {
  authoredOf,
  attributesOf,
  element,
  nameOf,
  optionNames,
  partOf,
  serverInstance,
  slotPropNames,
} from './builders'
import type { WebBuilder } from './builders'
import '../../src/stories/index'

const ROOT = storiesPrimitive as unknown as Primitive
const INDEXES = [0, 1, 2]

/** The tree of `storiesTree`: three items of one letter each, with the bar, controls and zones. */
function stories(): WebBuilder {
  const names = nameOf(ROOT.name)
  const tags = storiesTags as Record<string, string>
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(ROOT), ...slotPropNames(ROOT), 'aria-label'],
    markup({ 'aria-label': label, ...props }) {
      const instance = serverInstance(ROOT, props)
      const at = partOf(instance, names, tags)
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root'),
        at('progress', {}, INDEXES.map((index) => at('progressSegment', { index })).join('')) +
          at('autoplayControl', {}) +
          at('muteButton', {}) +
          at('viewport', {}, INDEXES.map((index) => at('item', { index }, 'ABC'[index])).join('')) +
          at('previous', {}) +
          at('next', {}),
        [authoredOf(ROOT, props).attributes, label ? `aria-label="${label}"` : '']
          .filter(Boolean)
          .join(' '),
      )
      instance.destroy()
      return html
    },
  }
}

export const storiesBuilders = (): Record<string, WebBuilder> => ({ stories: stories() })
