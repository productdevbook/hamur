import type { Primitive } from '@hamur/ui-core/primitive/index'
import { comboboxIconGlyph } from '@hamur/ui-dom/combobox-primitive'
import {
  phoneInputFlagState,
  phoneInputModel,
  phoneInputCallingCodeState,
  phoneInputPrimitive,
  phoneInputTree,
  phoneInputRegions,
  phoneInputTags,
} from '@hamur/ui-dom/phone-input'
import type { PhoneInputView } from '@hamur/ui-dom/phone-input'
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
import { shown } from './lists'
import '../../src/phone-input/index'

type TreeNode = { part?: string; props?: Record<string, unknown>; children?: unknown[] }
const treeRoot = (phoneInputTree.root as TreeNode).children?.find(
  (child) => (child as TreeNode).part === 'Root',
) as TreeNode

/** The regions and the locale the tree gives its Root, which the server instance needs for its list. */
const ROOT_PROPS = treeRoot.props ?? {}

const TARGET = phoneInputPrimitive as unknown as Primitive

/** The tree of `phoneInputTree`: the Trigger with its parts, the Input and the popup of every region. */
function phoneInput(): WebBuilder {
  const {
    valueInput: _value,
    countryInput: _country,
    ...tags
  } = phoneInputTags as Record<string, string>
  const names = nameOf(TARGET.name)
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(TARGET), ...slotPropNames(TARGET)],
    properties: ({ field: _, inPlace: __, ...props }) => ({
      [names('root')]: authoredOf(TARGET, { ...props, ...ROOT_PROPS }).properties,
    }),
    markup({ field: _, inPlace, ...given }) {
      const props = { ...given, ...ROOT_PROPS }
      const instance = serverInstance(TARGET, props)
      const plain = partOf(instance, names, tags)
      const at = shown(instance, plain)
      const view = instance.view(undefined) as unknown as { state: PhoneInputView; options: never }
      const flag = (region?: string) =>
        at('flag', { region }, phoneInputFlagState(view.state, view.options, { region }).flag ?? '')
      const code = (region?: string, placement?: string) =>
        at(
          'callingCode',
          { region, placement },
          phoneInputCallingCodeState(view.state, view.options, { region, placement }).text,
        )
      const items = phoneInputRegions(view.state, view.options)
        .map((region) =>
          plain(
            'item',
            { key: region, value: region },
            flag(region) + region + code(region, 'item'),
          ),
        )
        .join('')
      const popup = at(
        'popup',
        {},
        at('input', {}, '', ' aria-label="Search countries"') +
          at('empty', {}) +
          at('list', {}, items),
      )
      const positioner = at('positioner', {}, popup)
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root'),
        at(
          'trigger',
          {},
          flag() + code(undefined, 'trigger') + at('icon', {}, comboboxIconGlyph),
          ' aria-label="Country"',
        ) +
          at(
            'control',
            {},
            '',
            ` aria-label="Phone" value="${phoneInputModel(view.state, view.options).text}"`,
          ) +
          (inPlace ? positioner : at('portal', {}, positioner)),
        authoredOf(TARGET, given).attributes,
      )
      instance.destroy()
      return html
    },
  }
}

export const phoneInputBuilders = (): Record<string, WebBuilder> => ({
  'phone-input': phoneInput(),
})
