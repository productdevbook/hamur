import { emojiPickerPrimitive, emojiPickerTags, getEmojiPickerView } from '@hamur/ui-dom/emoji-picker'
import type { Primitive } from '@hamur/ui-core/primitive/index'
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
import { shown } from './lists'
import '../../src/emoji-picker/index'

const treeData = {
  locale: 'en',
  version: 15,
  groups: [
    { id: 'smileys', label: 'Smileys' },
    { id: 'food', label: 'Food' },
  ],
  emojis: [
    { emoji: '😀', name: 'grinning face', tags: ['smile'], group: 'smileys', version: 1 },
    { emoji: '😂', name: 'face with tears of joy', tags: ['laugh'], group: 'smileys', version: 1 },
    { emoji: '👋', name: 'waving hand', tags: ['hello'], group: 'smileys', version: 1, skins: { dark: '👋🏿' } },
    { emoji: '🍕', name: 'pizza', tags: ['cheese'], group: 'food', version: 1 },
  ],
}

const OPTIONS = { data: treeData, columns: 3, emojiVersion: 15, virtualized: false }

/** The element of a part the picker's elements make themselves, which the upgrade adopts by `data-id`. */
const generated = (html: string, id?: string | number) =>
  html.replace(/^(<[\w-]+)/, `$1 data-generated${id === undefined ? '' : ` data-id="${id}"`}`)

function emojiPicker(): WebBuilder {
  const target = emojiPickerPrimitive as unknown as Primitive
  const tags = emojiPickerTags as Record<string, string>
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(target), 'data-generated', 'data-id'],
    properties: (props) => ({
      [names('root')]: authoredOf(target, { ...OPTIONS, ...props }).properties,
    }),
    markup(props) {
      const options = { ...OPTIONS, ...props }
      const instance = serverInstance(target, options)
      const at = shown(instance, partOf(instance, names, tags))
      const view = getEmojiPickerView(
        ...(Object.values(
          instance.view({ read: (cell: { get(): unknown }) => cell.get() } as never),
        ) as [never, never]),
      )
      const groups = view.window.groups
        .map((group) =>
          generated(
            at('group', { key: group.id, group }, '__BODY__'),
            group.id,
          ).replace(
            '__BODY__',
            generated(at('groupLabel', { key: `${group.id}-label`, group }, group.label)) +
              group.rows
                .map((row) =>
                  generated(
                    at(
                      'row',
                      { key: row.index, row },
                      row.cells
                        .map((cell) => generated(at('item', { key: cell.key, cell }, cell.emoji), cell.key))
                        .join(''),
                    ),
                    row.index,
                  ),
                )
                .join(''),
          ),
        )
        .join('')
      const { attributes } = authoredOf(target, options)
      const inner =
        at('search', {}) +
        at('searchClear', {}, 'Clear') +
        at('categories', {}, at('category', { key: 0, value: 'smileys' }, 'Smileys')) +
        at(
          'viewport',
          {},
          at('loading', {}, 'Loading') +
            at('error', {}, 'Failed') +
            at('empty', {}, 'No emoji') +
            at('list', {}, groups),
        ) +
        at('activeEmoji', {}) +
        at('skinTone', {}, at('skinToneItem', { key: 1, value: 'dark' }))
      return (
        element(
          names('root'),
          tags.root,
          attributesOf(instance, 'root'),
          inner,
          `${attributes} id="ssr-emoji-picker"`,
        ) +
        at('status', {})
      )
    },
  }
}

export const emojiPickerBuilders = (): Record<string, WebBuilder> => ({
  'emoji-picker': emojiPicker(),
})
