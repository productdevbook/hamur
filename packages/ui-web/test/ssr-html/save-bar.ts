import { STICKY_CSS } from '@hamur/ui-core'
import type { Primitive } from '@hamur/ui-core/primitive/index'
import { saveBarPrimitive, saveBarTags } from '@hamur/ui-dom/save-bar'
import { authoredOf, nameOf, optionNames, partOf, serverInstance, slotPropNames } from './builders'
import type { WebBuilder } from './builders'
import '../../src/save-bar/index'

const SAVE_BAR = saveBarPrimitive as unknown as Primitive
const tags = saveBarTags as Record<string, string>

/** The tree of `saveBarTree`: the Bar with its text and both buttons, and the Status beside it. */
function saveBar(): WebBuilder {
  // `nameOf` is read late: `builders` imports this module.
  const names = nameOf(SAVE_BAR.name)
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(SAVE_BAR), ...slotPropNames(SAVE_BAR)],
    properties: (props) => ({ [names('root')]: authoredOf(SAVE_BAR, props).properties }),
    transparent: [names('root')],
    markup({ nativeButton: _, ...props }) {
      const instance = serverInstance(SAVE_BAR, props)
      const at = partOf(instance, names, tags)
      const { attributes } = authoredOf(SAVE_BAR, props)
      const bar = at(
        'bar',
        {},
        'Unsaved changes' + at('discard', {}, 'Discard') + at('save', {}, 'Save'),
      )
      const html = `<${names('root')}${attributes ? ` ${attributes}` : ''}><style>${STICKY_CSS}</style>${bar}${at('status', {})}</${names('root')}>`
      instance.destroy()
      return html
    },
  }
}

export const saveBarBuilders = (): Record<string, WebBuilder> => ({ 'save-bar': saveBar() })
