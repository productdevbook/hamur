import type { Primitive } from '@hamur/ui-core/primitive/index'
import {
  wheelPickerColumnPrimitive,
  wheelPickerColumnTags,
  wheelPickerPrimitive,
  wheelPickerTags,
} from '@hamur/ui-dom/wheel-picker'
import { attributesOf, authoredOf, element, nameOf, optionNames, serverInstance } from './builders'
import type { WebBuilder } from './builders'
import '../../src/wheel-picker/index'

const ROOT = wheelPickerPrimitive as unknown as Primitive
const COLUMN = wheelPickerColumnPrimitive as unknown as Primitive
const rootNames = (slot: string) => nameOf(ROOT.name)(slot)
// A Column's Items are named as the Root's parts: `<hamur-wheel-picker-item>`.
const names = (slot: string) => rootNames(slot === 'column' ? 'column' : slot)
const tags: Record<string, string> = {
  ...wheelPickerTags,
  column: wheelPickerColumnTags.root,
  item: wheelPickerColumnTags.item,
}

/** The tree of `wheelPickerTree`: two labelled Columns, the minutes starting at 30. */
function wheelPicker(): WebBuilder {
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(ROOT), 'read-only', 'default-value', 'value'],
    rootOptions: ({ rootDisabled, rootReadOnly }) => ({
      disabled: rootDisabled,
      readOnly: rootReadOnly,
    }),
    properties: () => ({}),
    markup({ rootDisabled, rootReadOnly, ...props }) {
      const root = serverInstance(ROOT, { disabled: rootDisabled, readOnly: rootReadOnly })
      const columns: ReturnType<typeof serverInstance>[] = []
      const at = (slot: string, inner = '', given: Record<string, unknown> = {}) =>
        element(names(slot), tags[slot], attributesOf(root, slot, given), inner)
      const column = (items: string[], options: Record<string, unknown>, own: string) => {
        const instance = serverInstance(COLUMN, { ...options, items, root })
        columns.push(instance)
        const rows = items.map((value) =>
          element(
            names('item'),
            tags.item,
            attributesOf(instance, 'item', { value, key: value }),
            value,
            `value="${value}"`,
          ),
        )
        return element(
          names('column'),
          tags.column,
          attributesOf(instance, 'root'),
          rows.join(''),
          own,
        )
      }
      const html = element(
        names('root'),
        tags.root,
        attributesOf(root, 'root'),
        at('indicator') +
          at('columnLabel', 'Hour', { key: '1' }) +
          column(
            ['07', '08', '09', '10'],
            props,
            [props.disabled && 'disabled', props.readOnly && 'read-only'].filter(Boolean).join(' '),
          ) +
          at('columnLabel', 'Minute', { key: '2' }) +
          column(['00', '15', '30', '45'], { defaultValue: '30' }, 'default-value="30"'),
        [
          authoredOf(ROOT, { disabled: rootDisabled, readOnly: rootReadOnly }).attributes,
          'aria-label="Time"',
        ]
          .filter(Boolean)
          .join(' '),
      )
      for (const each of columns) each.destroy()
      root.destroy()
      return html
    },
  }
}

export const wheelPickerBuilders = (): Record<string, WebBuilder> => ({
  'wheel-picker': wheelPicker(),
})
