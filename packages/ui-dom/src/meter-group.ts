import { defineRangeGroup, rangeGroupDocs, rangeGroupItemTags, rangeGroupTags } from './range-group'
import type { PartTree } from '@hamur/ui-core/primitive/index'

const meterGroup = /* @__PURE__ */ defineRangeGroup('meter-group', false, { max: 100 } as const)

/** MeterGroup as a primitive (`defineRangeGroup`): the group, its label, total, track and indicators. */
export const meterGroupPrimitive = meterGroup.group
/** A MeterGroup.Item: a `meter` of one entry, with its label and value. */
export const meterGroupItemPrimitive = meterGroup.item
/** What the group's Value renders (`children(formattedValue, total)` when given). */
export const getMeterGroupValueChildren = meterGroup.valueChildren
/** What an ItemValue renders, from the Item's instance. */
export const getMeterGroupItemValueChildren = meterGroup.itemValueChildren

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const meterGroupTags = rangeGroupTags
export const meterGroupItemTags = rangeGroupItemTags

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const meterGroupDocs = /* @__PURE__ */ rangeGroupDocs(
  'meter-group',
  false,
  meterGroupItemPrimitive,
)

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const meterGroupSamples = {
  value: [
    [30, 20],
    [0, 40],
    [80, 60],
  ],
  max: [undefined, 200],
  format: [undefined, { style: 'currency', currency: 'USD' }],
}

export const meterGroupTree: PartTree = {
  component: 'MeterGroup',
  root: {
    part: 'Root',
    options: true,
    children: [
      { part: 'Label', when: 'label', children: ['Storage'] },
      { part: 'Value' },
      {
        part: 'Track',
        children: [
          { part: 'Indicator', props: { index: 0 } },
          { part: 'Indicator', props: { index: 1 } },
        ],
      },
      {
        part: 'Item',
        props: { index: 0 },
        children: [{ part: 'ItemLabel', children: ['Entry 0'] }, { part: 'ItemValue' }],
      },
      {
        part: 'Item',
        props: { index: 1 },
        children: [{ part: 'ItemLabel', children: ['Entry 1'] }, { part: 'ItemValue' }],
      },
    ],
  },
}
