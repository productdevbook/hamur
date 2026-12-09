import { defineRangeGroup, rangeGroupDocs, rangeGroupItemTags, rangeGroupTags } from './range-group'
import type { PartTree } from '@hamur/ui-core/primitive/index'

const progressGroup = /* @__PURE__ */ defineRangeGroup('progress-group', true, {
  max: 100,
} as const)

/** ProgressGroup as a primitive (`defineRangeGroup`): the group, its label, total, track and indicators. */
export const progressGroupPrimitive = progressGroup.group
/** A ProgressGroup.Item: a `progressbar` of one entry, with its label and value. */
export const progressGroupItemPrimitive = progressGroup.item
/** What the group's Value renders (`children(formattedValue, total)` when given). */
export const getProgressGroupValueChildren = progressGroup.valueChildren
/** What an ItemValue renders, from the Item's instance. */
export const getProgressGroupItemValueChildren = progressGroup.itemValueChildren

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const progressGroupTags = rangeGroupTags
export const progressGroupItemTags = rangeGroupItemTags

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const progressGroupDocs = /* @__PURE__ */ rangeGroupDocs(
  'progress-group',
  true,
  progressGroupItemPrimitive,
)

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const progressGroupSamples = {
  value: [null, [30, 20], [60, 40]],
  max: [undefined, 200],
  format: [undefined, { style: 'currency', currency: 'USD' }],
}

export const progressGroupTree: PartTree = {
  component: 'ProgressGroup',
  root: {
    part: 'Root',
    options: true,
    children: [
      { part: 'Label', when: 'label', children: ['Upload'] },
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
        children: [{ part: 'ItemLabel', children: ['Part 0'] }, { part: 'ItemValue' }],
      },
      {
        part: 'Item',
        props: { index: 1 },
        children: [{ part: 'ItemLabel', children: ['Part 1'] }, { part: 'ItemValue' }],
      },
    ],
  },
}
