import type { Primitive } from '@hamur/ui-core/primitive/index'
import { swipeActionsPrimitive, swipeActionsTags } from '@hamur/ui-dom/swipe-actions'
import {
  attributesOf,
  authoredOf,
  element,
  nameOf,
  optionNames,
  partOf,
  serverInstance,
} from './builders'
import type { WebBuilder } from './builders'
import '../../src/swipe-actions/index'

const ROOT = swipeActionsPrimitive as unknown as Primitive

/** The tree of `swipeActionsTree`: a start Actions, the Content with its Trigger and an end Actions. */
function swipeActions(): WebBuilder {
  const names = nameOf(ROOT.name)
  const tags = swipeActionsTags as Record<string, string>
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(ROOT), 'side'],
    properties: (props) => ({ [names('root')]: authoredOf(ROOT, props).properties }),
    markup(props) {
      const instance = serverInstance(ROOT, props)
      const part = partOf(instance, names, tags)
      const actions = (side: 'start' | 'end', inner: string) =>
        element(
          names('actions'),
          tags.actions,
          attributesOf(instance, 'actions', { side }),
          inner,
          `side="${side}"`,
        )
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root'),
        actions('start', part('action', {}, 'Pin')) +
          part(
            'content',
            {},
            `Report.pdf${part('trigger', {}, 'More', ' aria-label="More actions for Report.pdf"')}`,
          ) +
          actions(
            'end',
            part('action', {}, 'Archive') + part('action', { fullSwipe: true }, 'Delete'),
          ),
        authoredOf(ROOT, props).attributes,
      )
      instance.destroy()
      return html
    },
  }
}

export const swipeActionsBuilders = (): Record<string, WebBuilder> => ({
  'swipe-actions': swipeActions(),
})
