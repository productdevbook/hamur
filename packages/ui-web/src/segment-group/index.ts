import { NO_RADIO_PARENT } from '@hamur/ui-dom/radio'
import type { RadioApi } from '@hamur/ui-dom/radio'
import { RadioGroupFieldLink } from '@hamur/ui-dom/radio-group'
import {
  segmentGroupItemPrimitive,
  segmentGroupItemTags,
  segmentGroupPrimitive,
  segmentGroupTags,
} from '@hamur/ui-dom/segment-group'
import { controlRoot, fieldOf, groupOf, groupRoot, itemDisabledOf } from '../internals/field'
import { DEFAULT_LABELABLE, LABELABLE, contextOf, defineControl, provide } from '../internals/form'
import { attributeOption } from '../internals/own-parts'

const group = groupRoot(RadioGroupFieldLink, {
  legend: true,
  scoped: false,
  roving: true,
  groupField: true,
})

// The root is defined first: an Item reads its group's instance when it upgrades.
const root = defineControl(segmentGroupPrimitive, segmentGroupTags, {
  parts: {
    root: {
      ...group,
      options: attributeOption('value', 'defaultValue'),
      // The Field's label names the group: an Item takes neither its control id nor its label id.
      bind(element, instance, part) {
        const stop = group.bind?.(element, instance, part)
        const scope = () => contextOf(part.host, LABELABLE)
        const unprovide = provide(part.host, LABELABLE, {
          get value() {
            return Object.create((scope()?.value as object | undefined) ?? DEFAULT_LABELABLE, {
              controlId: { value: undefined },
              labelId: { value: undefined },
              registerControlId: { value: undefined },
              resetControlId: { value() {} },
            })
          },
          subscribe: (listener) => scope()?.subscribe(listener) ?? (() => {}),
        })
        return () => {
          unprovide()
          stop?.()
        }
      },
    },
  },
})

const item = defineControl(segmentGroupItemPrimitive, segmentGroupItemTags, {
  parts: {
    root: {
      options: attributeOption('value'),
      ...controlRoot('segment-group', (instance, host) => {
        const api = instance.api as RadioApi
        api.setGroup(groupOf(host, 'segment-group'))
        api.setParent({
          ...NO_RADIO_PARENT,
          itemDisabled: itemDisabledOf(host),
          setFieldTouched: fieldOf(host).setTouched,
        })
      }),
    },
  },
})

/** A single-choice bar of segments: `<hamur-segment-group>` around `<hamur-segment-group-item>`s. */
export const SegmentGroup = { Root: root.Root, Item: item.Root, Indicator: root.Indicator }
